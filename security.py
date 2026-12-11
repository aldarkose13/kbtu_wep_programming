"""Password hashing, JWT handling, the current-user dependency and role checks.

Roles, lowest to highest:
- guest      every new account; manages only its own RSVP (/rsvp) and account
- organizer  runs the wedding: venues, tables, menu, all RSVPs, seating, contacts
- admin      everything an organizer can do, plus managing user accounts and roles
"""
import os
import uuid
from datetime import datetime, timedelta, timezone
from typing import Annotated, Any

import bcrypt
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from orm.models import RevokedToken, User
from routers.common import DbSession

JWT_SECRET = os.environ["JWT_SECRET"]
if len(JWT_SECRET) < 32:
    raise RuntimeError("JWT_SECRET must be at least 32 characters long")
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_MINUTES = int(os.environ.get("JWT_EXPIRE_MINUTES", "60"))

ROLES = ("guest", "organizer", "admin")
ROLE_RANK = {role: rank for rank, role in enumerate(ROLES)}

bearer = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


def verify_password(password: str, password_hash: str) -> bool:
    raw = password.encode()
    if len(raw) > 72:  # bcrypt's limit; no stored password can be longer
        return False
    return bcrypt.checkpw(raw, password_hash.encode())


def create_access_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "ver": user.token_version,
        "jti": str(uuid.uuid4()),  # lets logout revoke exactly this token
        "iat": now,
        "exp": now + timedelta(minutes=JWT_EXPIRE_MINUTES),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def unauthorized(detail: str) -> HTTPException:
    return HTTPException(status_code=401, detail=detail, headers={"WWW-Authenticate": "Bearer"})


def get_token_payload(
    db: DbSession,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> dict[str, Any]:
    if credentials is None:
        raise unauthorized("Not authenticated")
    try:
        payload = jwt.decode(
            credentials.credentials,
            JWT_SECRET,
            algorithms=[JWT_ALGORITHM],
            options={"require": ["sub", "exp", "ver", "jti"]},
        )
        int(payload["sub"])
    except (jwt.InvalidTokenError, ValueError):
        raise unauthorized("Invalid or expired token")
    if db.get(RevokedToken, payload["jti"]) is not None:
        raise unauthorized("Invalid or expired token")  # logged out
    return payload


TokenPayload = Annotated[dict[str, Any], Depends(get_token_payload)]


def get_current_user(db: DbSession, payload: TokenPayload) -> User:
    user = db.get(User, int(payload["sub"]))
    # token_version changes with the password, which revokes older tokens
    if user is None or user.token_version != payload["ver"]:
        raise unauthorized("Invalid or expired token")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]


def require_role(minimum: str):
    """Dependency: the current user must hold `minimum` or a higher role (403 otherwise)."""
    def check(user: CurrentUser) -> User:
        if ROLE_RANK[user.role] < ROLE_RANK[minimum]:
            raise HTTPException(status_code=403, detail=f"This action requires the {minimum} role")
        return user
    return check


# Route-level dependency lists, e.g. @router.post(..., dependencies=ORGANIZER)
AUTH = [Depends(get_current_user)]
ORGANIZER = [Depends(require_role("organizer"))]
ADMIN = [Depends(require_role("admin"))]

AdminUser = Annotated[User, Depends(require_role("admin"))]
