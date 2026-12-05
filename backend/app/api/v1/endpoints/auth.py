from fastapi import APIRouter, Depends

from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.profile import AuthMeResponse

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.get("/me", response_model=AuthMeResponse, summary="Verify JWT and return user identity")
def read_authenticated_me(
    current_user: AuthenticatedUser = Depends(get_current_user),
) -> AuthMeResponse:
    """Return the verified user identity and role resolved on the backend."""
    return AuthMeResponse(
        user_id=current_user.user_id,
        email=current_user.email,
        phone=current_user.phone,
        role=current_user.role,
    )
