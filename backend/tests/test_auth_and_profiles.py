from datetime import datetime, timedelta, timezone
from typing import Generator
from uuid import uuid4

import jwt
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import Settings, get_settings
from app.core.database import Base, get_db
from app.main import app
from app.models.user import Profile, UserRole

TEST_JWT_SECRET = "test-supabase-jwt-secret-key-for-unit-tests-only"


def _make_token(
    user_id: str,
    email: str = "student@college.edu",
    expired: bool = False,
    extra_claims: dict | None = None,
) -> str:
    now = datetime.now(timezone.utc)
    exp = now - timedelta(minutes=5) if expired else now + timedelta(hours=1)
    payload = {
        "sub": user_id,
        "email": email,
        "aud": "authenticated",
        "exp": exp,
        "iat": now,
    }
    if extra_claims:
        payload.update(extra_claims)
    return jwt.encode(payload, TEST_JWT_SECRET, algorithm="HS256")


@pytest.fixture()
def test_client() -> Generator[tuple[TestClient, sessionmaker[Session]], None, None]:
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

    def override_get_db() -> Generator[Session, None, None]:
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    def override_settings() -> Settings:
        return Settings(
            supabase_jwt_secret=TEST_JWT_SECRET,
            database_url="sqlite:///:memory:",
        )

    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_settings] = override_settings

    with TestClient(app) as client:
        yield client, TestingSessionLocal

    app.dependency_overrides.clear()
    Base.metadata.drop_all(bind=engine)


def test_missing_and_invalid_tokens_rejected(test_client) -> None:
    client, _ = test_client

    assert client.get("/api/v1/auth/me").status_code == 401
    assert client.get("/api/v1/profiles/me").status_code == 401

    bad_headers = {"Authorization": "Bearer not-a-valid-jwt"}
    assert client.get("/api/v1/auth/me", headers=bad_headers).status_code == 401

    expired_token = _make_token(str(uuid4()), expired=True)
    expired_headers = {"Authorization": f"Bearer {expired_token}"}
    assert client.get("/api/v1/auth/me", headers=expired_headers).status_code == 401


def test_auth_me_ignores_client_metadata_role_and_uses_db_role(test_client) -> None:
    client, _ = test_client
    student_id = str(uuid4())
    # Even if user_metadata tries to spoof admin, backend resolves role from DB only.
    token = _make_token(
        student_id,
        email="spoof@college.edu",
        extra_claims={"user_metadata": {"role": "admin"}},
    )
    res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    body = res.json()
    assert body["user_id"] == student_id
    assert body["role"] == "student"


def test_profile_isolation_and_permitted_updates(test_client) -> None:
    client, _ = test_client
    student_a = str(uuid4())
    student_b = str(uuid4())

    headers_a = {"Authorization": f"Bearer {_make_token(student_a, email='a@college.edu')}"}
    headers_b = {"Authorization": f"Bearer {_make_token(student_b, email='b@college.edu')}"}

    profile_a = client.get("/api/v1/profiles/me", headers=headers_a)
    assert profile_a.status_code == 200
    assert profile_a.json()["id"] == student_a
    assert profile_a.json()["role"] == "student"

    profile_b = client.get("/api/v1/profiles/me", headers=headers_b)
    assert profile_b.status_code == 200
    assert profile_b.json()["id"] == student_b
    assert profile_b.json()["id"] != profile_a.json()["id"]

    update_res = client.patch(
        "/api/v1/profiles/me",
        headers=headers_a,
        json={
            "full_name": "Riya Kulkarni",
            "college": "COEP Pune",
            "department": "Computer Engineering",
            "current_study_year": 3,
            "graduation_year": 2027,
        },
    )
    assert update_res.status_code == 200
    updated = update_res.json()
    assert updated["full_name"] == "Riya Kulkarni"
    assert updated["college"] == "COEP Pune"

    # Attempt to escalate role or change student_code must fail validation (422)
    escalation_res = client.patch(
        "/api/v1/profiles/me",
        headers=headers_a,
        json={"role": "admin"},
    )
    assert escalation_res.status_code == 422

    code_tamper_res = client.patch(
        "/api/v1/profiles/me",
        headers=headers_a,
        json={"student_code": "STU-ADMIN"},
    )
    assert code_tamper_res.status_code == 422


def test_admin_route_enforcement_and_suspended_account(test_client) -> None:
    client, SessionLocal = test_client
    student_id = uuid4()
    admin_id = uuid4()

    with SessionLocal() as db:
        db.add(
            Profile(
                id=student_id,
                student_code="STU-1111AAAA",
                full_name="Regular Student",
                email="student1@college.edu",
                account_status="active",
            )
        )
        db.add(UserRole(user_id=student_id, role="student"))

        db.add(
            Profile(
                id=admin_id,
                student_code="STU-9999ZZZZ",
                full_name="Platform Admin",
                email="admin@placify.ai",
                account_status="active",
            )
        )
        db.add(UserRole(user_id=admin_id, role="admin"))
        db.commit()

    student_headers = {"Authorization": f"Bearer {_make_token(str(student_id), 'student1@college.edu')}"}
    admin_headers = {"Authorization": f"Bearer {_make_token(str(admin_id), 'admin@placify.ai')}"}

    assert client.get("/api/v1/admin/users", headers=student_headers).status_code == 403

    admin_res = client.get("/api/v1/admin/users", headers=admin_headers)
    assert admin_res.status_code == 200
    assert len(admin_res.json()) == 2

    # Suspend student and confirm access is blocked with 403
    with SessionLocal() as db:
        student_profile = db.get(Profile, student_id)
        assert student_profile is not None
        student_profile.account_status = "suspended"
        db.commit()

    assert client.get("/api/v1/profiles/me", headers=student_headers).status_code == 403


def test_supabase_url_normalization_and_es256_jwks_verification(
    test_client, monkeypatch: pytest.MonkeyPatch
) -> None:
    from types import SimpleNamespace
    from cryptography.hazmat.primitives.asymmetric import ec
    from app.core import security

    client, _ = test_client

    # Verify Settings strips accidental '/rest/v1/' suffix and detects placeholder DB URL
    sanitized = Settings(
        supabase_url="https://example-project.supabase.co/rest/v1/",
        database_url="postgresql://postgres:[YOUR-DATABASE-PASSWORD]@db.example-project.supabase.co:5432/postgres",
    )
    assert sanitized.supabase_url == "https://example-project.supabase.co"
    db_issue = sanitized.database_url_config_issue()
    assert db_issue is not None
    assert "YOUR-DATABASE-PASSWORD" in db_issue

    # Generate an ES256 keypair to simulate Supabase ECC signing keys
    private_key = ec.generate_private_key(ec.SECP256R1())
    public_key = private_key.public_key()
    user_id = str(uuid4())
    now = datetime.now(timezone.utc)
    es256_token = jwt.encode(
        {
            "sub": user_id,
            "email": "es256@college.edu",
            "aud": "authenticated",
            "exp": now + timedelta(hours=1),
            "iat": now,
        },
        private_key,
        algorithm="ES256",
        headers={"kid": "test-es256-kid"},
    )

    seen_jwks_urls: list[str] = []

    class FakeJWKClient:
        def __init__(self, url: str) -> None:
            seen_jwks_urls.append(url)

        def get_signing_key_from_jwt(self, _token: str):
            return SimpleNamespace(key=public_key)

    monkeypatch.setattr(
        security,
        "_get_jwk_client",
        lambda jwks_url: FakeJWKClient(jwks_url),
    )

    app.dependency_overrides[get_settings] = lambda: Settings(
        supabase_url="https://example-project.supabase.co/rest/v1/",
        database_url="sqlite:///:memory:",
    )

    res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {es256_token}"},
    )
    assert res.status_code == 200
    assert res.json()["user_id"] == user_id
    assert seen_jwks_urls == [
        "https://example-project.supabase.co/auth/v1/.well-known/jwks.json"
    ]

    # If JWKS endpoint is unreachable, backend returns 503 instead of masking as 401
    class FailingJWKClient:
        def get_signing_key_from_jwt(self, _token: str):
            raise jwt.PyJWKClientConnectionError("Connection refused")

    monkeypatch.setattr(security, "_get_jwk_client", lambda _url: FailingJWKClient())
    res_503 = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {es256_token}"},
    )
    assert res_503.status_code == 503
    assert "JWKS" in res_503.json()["detail"]
