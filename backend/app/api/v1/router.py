from fastapi import APIRouter

from app.api.v1.endpoints.admin import router as admin_router
from app.api.v1.endpoints.ai import router as ai_router
from app.api.v1.endpoints.assessments import router as assessments_router
from app.api.v1.endpoints.auth import router as auth_router
from app.api.v1.endpoints.certificates import router as certificates_router
from app.api.v1.endpoints.courses import router as courses_router
from app.api.v1.endpoints.dashboard import router as dashboard_router
from app.api.v1.endpoints.dsa import router as dsa_router
from app.api.v1.endpoints.health import router as health_router
from app.api.v1.endpoints.placement import router as placement_router
from app.api.v1.endpoints.profiles import router as profiles_router

api_router = APIRouter()
api_router.include_router(health_router)
api_router.include_router(auth_router)
api_router.include_router(profiles_router)
api_router.include_router(dashboard_router)
api_router.include_router(ai_router)
api_router.include_router(courses_router)
api_router.include_router(assessments_router)
api_router.include_router(certificates_router)
api_router.include_router(dsa_router)
api_router.include_router(placement_router)
api_router.include_router(admin_router)
