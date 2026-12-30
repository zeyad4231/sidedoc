from fastapi import APIRouter, HTTPException, Request, UploadFile
from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import joinedload, selectinload

from .access import CurrentUser, Db, load_document, role_of
from .config import MAX_UPLOAD_BYTES
from .content import ImportFailed, import_file, sanitise
from .models import Document, Share, User, now
from .schemas import (
    DocumentCreate,
    DocumentLists,
    DocumentOut,
    DocumentPatch,
    ImportOut,
    LoginIn,
    ShareIn,
    UserOut,
)

router = APIRouter(prefix="/api")
UNTITLED = "Untitled document"


def _summary(document: Document, user: User) -> dict:
    return {
        "id": document.id,
        "title": document.title,
        "owner": document.owner,
        "role": role_of(user, document),
        "shared_with": len(document.shares),
        "updated_at": document.updated_at,
        "updated_by": document.updated_by,
    }


def _full(document: Document, user: User) -> dict:
    return _summary(document, user) | {
        "content": document.content,
        "version": document.version,
        "shares": document.shares,
    }


# --- Sign-in (demo accounts, no passwords) ---


@router.get("/users", response_model=list[UserOut])
def list_demo_users(db: Db):
    return db.scalars(select(User).order_by(User.id)).all()


@router.get("/session", response_model=UserOut)
def get_session(user: CurrentUser):
    return user


@router.post("/session", response_model=UserOut)
def sign_in(body: LoginIn, request: Request, db: Db):
    user = db.get(User, body.user_id)
    if not user:
        raise HTTPException(404, "That account doesn't exist.")
    request.session["user_id"] = user.id
    return user


@router.delete("/session", status_code=204)
def sign_out(request: Request):
    request.session.clear()


# --- Documents ---


@router.get("/documents", response_model=DocumentLists)
def list_documents(user: CurrentUser, db: Db):
    shared_ids = select(Share.document_id).where(Share.user_id == user.id)
    documents = db.scalars(
        select(Document)
        .where(or_(Document.owner_id == user.id, Document.id.in_(shared_ids)))
        .options(
            joinedload(Document.owner),
            joinedload(Document.updated_by),
            selectinload(Document.shares),
        )
        .order_by(Document.updated_at.desc())
    ).all()
    return {
        "owned": [_summary(d, user) for d in documents if d.owner_id == user.id],
        "shared": [_summary(d, user) for d in documents if d.owner_id != user.id],
    }


def _create(db: Db, user: User, title: str, content: str) -> Document:
    document = Document(
        title=title.strip() or UNTITLED,
        content=content,
        owner_id=user.id,
        updated_by_id=user.id,
    )
    db.add(document)
    db.commit()
    return document


@router.post("/documents", response_model=DocumentOut, status_code=201)
def create_document(body: DocumentCreate, user: CurrentUser, db: Db):
    return _full(_create(db, user, body.title, sanitise(body.content)), user)


@router.post("/documents/import", response_model=ImportOut, status_code=201)
def import_document(file: UploadFile, user: CurrentUser, db: Db):
    # Read one byte past the limit: enough to know it's too big.
    data = file.file.read(MAX_UPLOAD_BYTES + 1)
    try:
        title, content, warnings = import_file(file.filename or "", data)
    except ImportFailed as error:
        raise HTTPException(422, str(error)) from error
    return {"document": _full(_create(db, user, title, content), user), "warnings": warnings}


@router.get("/documents/{document_id}", response_model=DocumentOut)
def get_document(document_id: str, user: CurrentUser, db: Db):
    return _full(load_document(db, user, document_id, "viewer"), user)


@router.patch("/documents/{document_id}", response_model=DocumentOut)
def save_document(document_id: str, body: DocumentPatch, user: CurrentUser, db: Db):
    document = load_document(db, user, document_id, "editor")
    changes: dict = {}
    if body.title is not None:
        changes["title"] = body.title.strip() or UNTITLED
    if body.content is not None:
        changes["content"] = sanitise(body.content)
    if not changes:
        raise HTTPException(422, "Nothing to save.")

    # Check and write in one statement, so two saves arriving together can't
    # both pass the version check.
    result = db.execute(
        update(Document)
        .where(Document.id == document_id, Document.version == body.base_version)
        .values(
            **changes,
            version=Document.version + 1,
            updated_at=now(),
            updated_by_id=user.id,
        )
        .execution_options(synchronize_session=False)
    )
    if result.rowcount == 0:
        db.rollback()
        db.refresh(document)
        # A retry after a lost response: this exact save already went through.
        if document.updated_by_id == user.id and all(
            getattr(document, field) == value for field, value in changes.items()
        ):
            return _full(document, user)
        raise HTTPException(
            409, f"{document.updated_by.name} saved a newer version while you were editing."
        )
    db.commit()
    db.refresh(document)
    return _full(document, user)


@router.delete("/documents/{document_id}", status_code=204)
def delete_document(document_id: str, user: CurrentUser, db: Db):
    db.delete(load_document(db, user, document_id, "owner"))
    db.commit()


# --- Sharing (owner only) ---


@router.put("/documents/{document_id}/shares", response_model=DocumentOut)
def share_document(document_id: str, body: ShareIn, user: CurrentUser, db: Db):
    """Give someone access, or change the role they already have."""
    document = load_document(db, user, document_id, "owner")
    email = body.email.strip().lower()
    person = db.scalar(select(User).where(func.lower(User.email) == email))
    if not person:
        raise HTTPException(404, f"No account uses {email}.")
    if person.id == user.id:
        raise HTTPException(422, "You already own this document.")
    existing = next((s for s in document.shares if s.user_id == person.id), None)
    if existing:
        existing.role = body.role
    else:
        document.shares.append(Share(user_id=person.id, role=body.role))
    db.commit()
    db.refresh(document)
    return _full(document, user)


@router.delete("/documents/{document_id}/shares/{user_id}", response_model=DocumentOut)
def remove_share(document_id: str, user_id: int, user: CurrentUser, db: Db):
    document = load_document(db, user, document_id, "owner")
    share = next((s for s in document.shares if s.user_id == user_id), None)
    if not share:
        raise HTTPException(404, "That person doesn't have access.")
    document.shares.remove(share)
    db.commit()
    db.refresh(document)
    return _full(document, user)
