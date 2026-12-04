
import os
import sys

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from database import Base, get_db, make_engine  # noqa: E402
import main  
from main import app  


@pytest.fixture()
def db_session():
    engine = make_engine("sqlite://", in_memory=True)
    TestingSessionLocal = sessionmaker(
        bind=engine, autoflush=False, expire_on_commit=False
    )
    Base.metadata.create_all(bind=engine)

    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture()
def client(db_session):

    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture()
def manager_token(client):
    client.post(
        "/auth/register",
        json={"username": "manager1", "password": "secret123"},
    )
    login = client.post(
        "/auth/login",
        json={"username": "manager1", "password": "secret123"},
    )
    return login.json()["access_token"]


@pytest.fixture()
def staff_token(client, manager_token):
    client.post(
        "/auth/register",
        json={"username": "staff1", "password": "secret123"},
    )
    login = client.post(
        "/auth/login",
        json={"username": "staff1", "password": "secret123"},
    )
    return login.json()["access_token"]


def auth_header(token):
    return {"Authorization": f"Bearer {token}"}