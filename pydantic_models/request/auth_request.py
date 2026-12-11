from typing import Literal

from pydantic import BaseModel, Field, field_validator


def normalize_username(value: str) -> str:
    return value.strip().lower()


def check_password_bytes(value: str) -> str:
    if len(value.encode()) > 72:
        raise ValueError("password must be at most 72 bytes")
    return value


class UsernameRequest(BaseModel):
    username: str = Field(min_length=3, max_length=50, pattern=r"^[A-Za-z0-9_.-]+$")

    _lower = field_validator("username")(normalize_username)


class SignupRequest(UsernameRequest):
    password: str = Field(min_length=8, max_length=72)

    _bytes = field_validator("password")(check_password_bytes)


class LoginRequest(BaseModel):
    username: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=1, max_length=200)

    _lower = field_validator("username")(normalize_username)


class RoleRequest(BaseModel):
    """Body of PATCH /users/{id}/role (admin only)."""
    role: Literal["guest", "organizer", "admin"]


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=200)
    new_password: str = Field(min_length=8, max_length=72)

    _bytes = field_validator("new_password")(check_password_bytes)
