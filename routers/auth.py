from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import delete, select

from orm.models import RevokedToken, User
from pydantic_models.request.auth_request import LoginRequest, SignupRequest
from pydantic_models.response.auth_out import TokenOut, UserOut
from routers.common import DbSession, commit_or_500
from security import (
    CurrentUser, TokenPayload, create_access_token, hash_password, unauthorized, verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])

# compared against when the username is unknown, so both cases take the same time
DUMMY_HASH = hash_password("dummy-password")


@router.post("/signup", status_code=201, response_model=UserOut)
def signup(request: SignupRequest, db: DbSession):
    """Anyone can sign up. New accounts always get the `guest` role."""
    if db.scalar(select(User).where(User.username == request.username)):
        raise HTTPException(status_code=409, detail="Username is already taken")
    user = User(username=request.username, password_hash=hash_password(request.password), role="guest")
    db.add(user)
    commit_or_500(db)
    db.refresh(user)
    return user


@router.post("/login", response_model=TokenOut)
def login(request: LoginRequest, db: DbSession):
    user = db.scalar(select(User).where(User.username == request.username))
    valid = verify_password(request.password, user.password_hash if user else DUMMY_HASH)
    if user is None or not valid:
        raise unauthorized("Incorrect username or password")
    return TokenOut(access_token=create_access_token(user))


@router.post("/logout", status_code=204)
def logout(payload: TokenPayload, user: CurrentUser, db: DbSession):
    """Revokes the token used for this request; later requests with it get 401."""
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    db.execute(delete(RevokedToken).where(RevokedToken.expires_at < now))  # housekeeping
    expires_at = datetime.fromtimestamp(payload["exp"], tz=timezone.utc).replace(tzinfo=None)
    db.add(RevokedToken(jti=payload["jti"], expires_at=expires_at))
    commit_or_500(db)
    return Response(status_code=204)
