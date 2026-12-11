"""Accounts. `/users/me*` is the current user's own account (any role);
the other routes are user management and need the admin role."""
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Response
from sqlalchemy import func, select

from orm.models import User
from pydantic_models.request.auth_request import PasswordChangeRequest, RoleRequest, UsernameRequest
from pydantic_models.response.auth_out import TokenOut, UserOut
from pydantic_models.response.page import Page
from routers.common import DbSession, Paging, Search, commit_or_500, paginate
from security import ADMIN, AdminUser, CurrentUser, create_access_token, hash_password, verify_password

router = APIRouter(prefix="/users", tags=["users"])

SORT_COLUMNS = {"id": User.id, "username": User.username, "role": User.role, "created_at": User.created_at}


def is_last_admin(db: DbSession, user: User) -> bool:
    admins = db.scalar(select(func.count()).select_from(User).where(User.role == "admin"))
    return user.role == "admin" and admins <= 1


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
    """Deletes the account and the guest's own RSVP. The last admin cannot leave."""
    if is_last_admin(db, user):
        raise HTTPException(status_code=409, detail="You are the only admin; make someone else admin first")
    db.delete(user)
    commit_or_500(db)
    return Response(status_code=204)


# ---------- admin: user management ----------

@router.get("/", response_model=Page[UserOut], dependencies=ADMIN)
def list_users(
    db: DbSession,
    paging: Paging,
    search: Search = None,
    role: Annotated[Literal["guest", "organizer", "admin"] | None, Query()] = None,
    sort: Annotated[Literal["id", "username", "role", "created_at"], Query()] = "id",
):
    stmt = select(User)
    if search:
        stmt = stmt.where(User.username.icontains(search.strip().lower(), autoescape=True))
    if role:
        stmt = stmt.where(User.role == role)
    return paginate(db, stmt, paging, SORT_COLUMNS[sort], User.id)


def get_user_or_404(db: DbSession, user_id: int) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=404, detail=f"User with id {user_id} not found")
    return user


@router.patch("/{user_id}/role", response_model=UserOut)
def set_role(user_id: int, request: RoleRequest, admin: AdminUser, db: DbSession):
    user = get_user_or_404(db, user_id)
    if user.id == admin.id:
        raise HTTPException(status_code=409, detail="You cannot change your own role")
    user.role = request.role
    commit_or_500(db)
    db.refresh(user)
    return user


@router.delete("/{user_id}", status_code=204)
def delete_user(user_id: int, admin: AdminUser, db: DbSession):
    user = get_user_or_404(db, user_id)
    if user.id == admin.id:
        raise HTTPException(status_code=409, detail="Use DELETE /users/me to delete your own account")
    db.delete(user)
    commit_or_500(db)
    return Response(status_code=204)
