import logging
from dataclasses import dataclass
from functools import lru_cache
from typing import Any, Literal
from uuid import UUID

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings, normalize_supabase_origin
from app.core.database import get_db
from app.models.user import Profile, UserRole

logger = logging.getLogger("placify.auth")
bearer_scheme = HTTPBearer(auto_error=False)


@dataclass(frozen=True)
class AuthenticatedUser:
    """Verified user identity extracted from Supabase JWT and DB role records."""

    user_id: UUID
    email: str | None
    phone: str | None
    role: Literal["student", "admin"]


@lru_cache(maxsize=4)
def _get_jwk_client(jwks_url: str) -> PyJWKClient:
    return PyJWKClient(jwks_url, timeout=5)


def verify_supabase_jwt(token: str, settings: Settings) -> dict[str, Any]:
    """Verify a Supabase-issued JWT using HS256 secret or Supabase JWKS."""
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError as exc:
        logger.warning("auth_failure: category=invalid_token_header")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token header.",
        ) from exc

    alg = str(header.get("alg") or "HS256")

    try:
        if alg.startswith("HS"):
            if not settings.supabase_jwt_secret:
                logger.error("auth_failure: category=missing_jwt_secret alg=%s", alg)
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="SUPABASE_JWT_SECRET is not configured on the backend.",
                )
            payload = jwt.decode(
                token,
                settings.supabase_jwt_secret,
                algorithms=[alg],
                audience="authenticated",
            )
        else:
            supabase_origin = normalize_supabase_origin(settings.supabase_url)
            if not supabase_origin:
                logger.error("auth_failure: category=missing_supabase_url alg=%s", alg)
                raise HTTPException(
                    status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                    detail="SUPABASE_URL is not configured for JWKS verification.",
                )
            jwks_url = f"{supabase_origin}/auth/v1/.well-known/jwks.json"
            signing_key = _get_jwk_client(jwks_url).get_signing_key_from_jwt(token)
            payload = jwt.decode(
                token,
                signing_key.key,
                algorithms=[alg],
                audience="authenticated",
            )
    except HTTPException:
        raise
    except jwt.ExpiredSignatureError as exc:
        logger.warning("auth_failure: category=expired_token alg=%s", alg)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token has expired.",
        ) from exc
    except jwt.PyJWKClientConnectionError as exc:
        logger.error("auth_failure: category=jwks_unreachable alg=%s", alg)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to reach Supabase JWKS endpoint to verify authentication token.",
        ) from exc
    except jwt.PyJWKClientError as exc:
        logger.warning("auth_failure: category=jwks_key_error alg=%s", alg)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication signing key could not be verified.",
        ) from exc
    except jwt.PyJWTError as exc:
        logger.warning("auth_failure: category=invalid_jwt alg=%s", alg)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate authentication credentials.",
        ) from exc

    if not payload.get("sub"):
        logger.warning("auth_failure: category=missing_sub alg=%s", alg)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token subject claim is missing.",
        )

    return payload


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> AuthenticatedUser:
    """Validate Bearer JWT and resolve authoritative user identity and role from DB."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        logger.info("auth_failure: category=missing_bearer")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Bearer authentication token.",
        )

    claims = verify_supabase_jwt(credentials.credentials, settings)

    try:
        user_id = UUID(str(claims["sub"]))
    except ValueError as exc:
        logger.warning("auth_failure: category=invalid_sub_uuid")
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid user identifier in token.",
        ) from exc

    try:
        profile = db.scalar(select(Profile).where(Profile.id == user_id))
        if profile is not None and profile.account_status == "suspended":
            logger.warning("auth_failure: category=account_suspended user_id=%s", user_id)
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This student account has been suspended.",
            )

        db_role = db.scalar(select(UserRole.role).where(UserRole.user_id == user_id))
    except HTTPException:
        raise
    except SQLAlchemyError as exc:
        config_issue = settings.database_url_config_issue()
        logger.error(
            "auth_db_failure: category=%s user_id=%s",
            type(exc).__name__,
            user_id,
            exc_info=settings.environment == "development" or settings.debug,
        )
        detail = (
            config_issue
            or "Database connection failed while verifying your account. Confirm PostgreSQL is reachable and migrations are applied."
        )
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=detail,
        ) from exc

    resolved_role: Literal["student", "admin"] = "admin" if db_role == "admin" else "student"
    logger.debug("auth_success: user_id=%s role=%s", user_id, resolved_role)

    return AuthenticatedUser(
        user_id=user_id,
        email=claims.get("email"),
        phone=claims.get("phone"),
        role=resolved_role,
    )


def require_admin(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> AuthenticatedUser:
    """Restrict access to verified administrator accounts only."""
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator privileges required.",
        )
    return current_user


def get_optional_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    settings: Settings = Depends(get_settings),
    db: Session = Depends(get_db),
) -> AuthenticatedUser | None:
    """Resolve authenticated user if Bearer token is present; otherwise return None."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        return None
    return get_current_user(credentials=credentials, settings=settings, db=db)
