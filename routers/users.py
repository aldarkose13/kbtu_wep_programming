"""The current user's own account. Every route requires a token."""
from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import select

from orm.models import User
from pydantic_models.request.auth_request import PasswordChangeRequest, UsernameRequest
from pydantic_models.response.auth_out import TokenOut, UserOut
from routers.common import DbSession, commit_or_500
from security import CurrentUser, create_access_token, hash_password, verify_password

router = APIRouter(prefix="/users", tags=["users"])


@router.get("/me", response_model=UserOut)
def get_me(user: CurrentUser):
    return user


@router.patch("/me", response_model=UserOut)
def update_username(request: UsernameRequest, user: CurrentUser, db: DbSession):
    other = db.scalar(select(User).where(User.username == request.username, User.id != user.id))
    if other:
        raise HTTPException(status_code=409, detail="Username is already taken")
    user.username = request.username
    commit_or_500(db)
    db.refresh(user)
    return user


@router.put("/me/password", response_model=TokenOut)
def change_password(request: PasswordChangeRequest, user: CurrentUser, db: DbSession):
    """Revokes all earlier tokens and returns a fresh one."""
    # 400, not 401: the session is fine, only the typed password is wrong
    if not verify_password(request.current_password, user.password_hash):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    user.password_hash = hash_password(request.new_password)
    user.token_version += 1
    commit_or_500(db)
    db.refresh(user)
    return TokenOut(access_token=create_access_token(user))


@router.delete("/me", status_code=204)
def delete_me(user: CurrentUser, db: DbSession):
    db.delete(user)
    commit_or_500(db)
    return Response(status_code=204)
