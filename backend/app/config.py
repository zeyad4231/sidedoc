"""Settings, read once from environment variables. Defaults suit local use."""

import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def normalise_db_url(url: str) -> str:
    """Neon hands out postgres:// URLs; SQLAlchemy needs the driver named."""
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url[len(prefix) :]
    return url


DATABASE_URL = normalise_db_url(
    os.getenv("DATABASE_URL", "").strip() or f"sqlite:///{ROOT / 'sidedoc.db'}"
)
PRODUCTION = os.getenv("APP_ENV") == "production"
SECRET_KEY = os.getenv("SECRET_KEY", "")
if not SECRET_KEY:
    if PRODUCTION:
        raise RuntimeError("SECRET_KEY must be set when APP_ENV=production")
    SECRET_KEY = "local-development-only"

STATIC_DIR = Path(os.getenv("STATIC_DIR", ROOT / "frontend" / "dist"))

MAX_UPLOAD_BYTES = 2 * 1024 * 1024
MAX_CONTENT_CHARS = 1_000_000
MAX_TITLE_CHARS = 200
