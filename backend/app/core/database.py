import logging
from typing import Generator

from fastapi import HTTPException, status
from sqlalchemy import create_engine
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings

logger = logging.getLogger("placify.database")


class Base(DeclarativeBase):
    """Base SQLAlchemy declarative model."""


def _create_session_factory() -> sessionmaker[Session] | None:
    settings = get_settings()
    if not settings.database_url:
        return None
    connect_args: dict[str, object] = {}
    engine_kwargs: dict[str, object] = {"pool_pre_ping": True}
    if settings.database_url.startswith("postgresql"):
        connect_args["connect_timeout"] = 5
        engine_kwargs["pool_recycle"] = 300
        engine_kwargs["pool_size"] = 5
        engine_kwargs["max_overflow"] = 5
    engine = create_engine(
        settings.database_url,
        connect_args=connect_args,
        **engine_kwargs,
    )
    return sessionmaker(autocommit=False, autoflush=False, bind=engine)


SessionLocal = _create_session_factory()


def get_db() -> Generator[Session, None, None]:
    """Yield a database session when DATABASE_URL is configured."""
    settings = get_settings()
    config_issue = settings.database_url_config_issue()
    if config_issue:
        logger.error("db_config_error: %s", config_issue)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=config_issue,
        )
    if SessionLocal is None:
        logger.error("db_not_configured: SessionLocal is None")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Database is not configured. Set DATABASE_URL in backend/.env.",
        )
    db = SessionLocal()
    try:
        yield db
    except SQLAlchemyError as exc:
        logger.error(
            "db_session_error: category=%s",
            type(exc).__name__,
            exc_info=settings.environment == "development" or settings.debug,
        )
        raise
    finally:
        db.close()
