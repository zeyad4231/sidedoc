from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.sessions import SessionMiddleware

from .config import PRODUCTION, SECRET_KEY, STATIC_DIR
from .db import Base, SessionLocal, engine
from .routes import router
from .seed import seed


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(engine)
    with SessionLocal() as db:
        seed(db)
    yield


app = FastAPI(title="Sidedoc", lifespan=lifespan)
app.add_middleware(SessionMiddleware, secret_key=SECRET_KEY, same_site="lax", https_only=PRODUCTION)


@app.middleware("http")
async def security_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    if request.url.path.startswith("/api"):
        response.headers["Cache-Control"] = "no-store"
    return response


@app.get("/healthz")
def health():
    """Doesn't touch the database, so checks don't keep a free Neon instance awake."""
    return {"ok": True}


app.include_router(router)


@app.get("/api/{path:path}", include_in_schema=False)
def unknown_api(path: str):
    raise HTTPException(404, "Not found.")


# In production this process also serves the built frontend. In development Vite
# does, so the folder may not exist.
if (STATIC_DIR / "index.html").exists():
    app.mount("/assets", StaticFiles(directory=STATIC_DIR / "assets"), name="assets")

    @app.get("/{path:path}", include_in_schema=False)
    def frontend(path: str):
        if path == "favicon.svg":
            return FileResponse(STATIC_DIR / "favicon.svg")
        return FileResponse(STATIC_DIR / "index.html", headers={"Cache-Control": "no-cache"})
