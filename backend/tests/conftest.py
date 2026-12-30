import os
import tempfile

# Set before the app is imported. TEST_DATABASE_URL runs the same suite on Postgres.
os.environ["DATABASE_URL"] = (
    os.getenv("TEST_DATABASE_URL") or f"sqlite:///{tempfile.mkdtemp()}/test.db"
)

import pytest
from fastapi.testclient import TestClient

from app.db import Base, engine
from app.main import app


@pytest.fixture
def sign_in():
    """sign_in("alice") returns a client with its own cookies. Fresh database per test."""
    Base.metadata.drop_all(engine)
    with TestClient(app) as anonymous:  # runs startup: creates tables, seeds users
        users = {u["email"].split("@")[0]: u for u in anonymous.get("/api/users").json()}

        def _sign_in(name: str | None) -> TestClient:
            client = TestClient(app)
            if name:
                client.post("/api/session", json={"user_id": users[name]["id"]})
                client.user = users[name]
            return client

        yield _sign_in


@pytest.fixture
def alice(sign_in):
    return sign_in("alice")


@pytest.fixture
def bob(sign_in):
    return sign_in("bob")


@pytest.fixture
def doc(alice):
    return alice.post("/api/documents", json={"title": "Plan", "content": "<p>v1</p>"}).json()
