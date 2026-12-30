from datetime import UTC, datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field

from .config import MAX_CONTENT_CHARS, MAX_TITLE_CHARS

Role = Literal["owner", "editor", "viewer"]
ShareRole = Literal["editor", "viewer"]


def _as_utc(value: datetime) -> datetime:
    # SQLite drops the timezone. Everything is written in UTC, so put it back.
    return value if value.tzinfo else value.replace(tzinfo=UTC)


def _drop_nul(value: str) -> str:
    return value.replace("\x00", "")  # Postgres refuses NUL characters in text


UtcDatetime = Annotated[datetime, AfterValidator(_as_utc)]
Title = Annotated[str, Field(max_length=MAX_TITLE_CHARS), AfterValidator(_drop_nul)]
Content = Annotated[str, Field(max_length=MAX_CONTENT_CHARS), AfterValidator(_drop_nul)]


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    email: str
    name: str


class LoginIn(BaseModel):
    user_id: int


class ShareIn(BaseModel):
    email: Annotated[str, Field(min_length=1, max_length=254)]
    role: ShareRole


class ShareOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    user: UserOut
    role: ShareRole


class DocumentCreate(BaseModel):
    title: Title = ""
    content: Content = ""


class DocumentPatch(BaseModel):
    base_version: int
    title: Title | None = None
    content: Content | None = None


class DocumentSummary(BaseModel):
    id: str
    title: str
    owner: UserOut
    role: Role
    shared_with: int
    updated_at: UtcDatetime
    updated_by: UserOut


class DocumentOut(DocumentSummary):
    content: str
    version: int
    shares: list[ShareOut]


class DocumentLists(BaseModel):
    owned: list[DocumentSummary]
    shared: list[DocumentSummary]


class ImportOut(BaseModel):
    document: DocumentOut
    warnings: list[str]
