import logging
import time

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from sqlalchemy.exc import SQLAlchemyError

from app.api.v1.router import api_router
from app.core.config import get_settings
from app.core.rate_limit import limiter

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
)
logger = logging.getLogger("placify.api")


def create_app() -> FastAPI:
    """Construct and configure the FastAPI application."""
    settings = get_settings()

    db_issue = settings.database_url_config_issue()
    if db_issue:
        logger.warning("startup_db_warning: %s", db_issue)
    logger.info(
        "startup_config: env=%s supabase_configured=%s jwt_secret_configured=%s gemini_configured=%s",
        settings.environment,
        bool(settings.supabase_url),
        bool(settings.supabase_jwt_secret),
        bool(settings.gemini_api_key) and "your-" not in settings.gemini_api_key,
    )

    application = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description="Backend API for Placify AI — Learn. Build. Practice. Get Placed.",
        docs_url="/docs",
        redoc_url="/redoc",
    )
    application.state.limiter = limiter
    application.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

    @application.exception_handler(SQLAlchemyError)
    async def handle_sqlalchemy_error(
        request: Request, exc: SQLAlchemyError
    ) -> JSONResponse:
        logger.error(
            "database_error: route=%s category=%s",
            request.url.path,
            type(exc).__name__,
            exc_info=settings.environment == "development" or settings.debug,
        )
        config_issue = settings.database_url_config_issue()
        detail = (
            config_issue
            or "Database service is temporarily unavailable. Confirm PostgreSQL connectivity and migrations."
        )
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"detail": detail},
        )

    @application.middleware("http")
    async def log_requests(request: Request, call_next):
        started = time.perf_counter()
        response = await call_next(request)
        elapsed_ms = round((time.perf_counter() - started) * 1000.0, 1)
        logger.info(
            "http_request: method=%s path=%s status=%s duration_ms=%s",
            request.method,
            request.url.path,
            response.status_code,
            elapsed_ms,
        )
        return response

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.include_router(api_router, prefix=settings.api_v1_prefix)

    @application.get("/", tags=["Root"])
    def root() -> dict[str, str]:
        return {
            "service": settings.app_name,
            "version": settings.app_version,
            "docs": "/docs",
        }

    return application


app = create_app()
