"""Who can do what. Every document route goes through load_document()."""

from typing import Annotated

from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from .db import get_db
from .models import Document, User

RANK = {"viewer": 1, "editor": 2, "owner": 3}

Db = Annotated[Session, Depends(get_db)]


def current_user(request: Request, db: Db) -> User:
    user_id = request.session.get("user_id")
    user = db.get(User, user_id) if user_id else None
    if not user:
        raise HTTPException(401, "Please sign in.")
    return user


CurrentUser = Annotated[User, Depends(current_user)]


def role_of(user: User, document: Document) -> str | None:
    if document.owner_id == user.id:
        return "owner"
    return next((s.role for s in document.shares if s.user_id == user.id), None)


def load_document(db: Session, user: User, document_id: str, need: str) -> Document:
    document = db.get(Document, document_id)
    role = role_of(user, document) if document else None
    # Same answer for "missing" and "not yours", so ids can't be probed.
    if not document or not role:
        raise HTTPException(404, "This document doesn't exist, or you don't have access to it.")
    if RANK[role] < RANK[need]:
        if need == "owner":
            raise HTTPException(403, "Only the owner can do that.")
        raise HTTPException(403, "You can view this document but not edit it.")
    return document
