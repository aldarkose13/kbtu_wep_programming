from typing import Optional

from pydantic import BaseModel, Field


class ContactRequest(BaseModel):
    registration_id: int = Field(ge=1)
    phone: str = Field(min_length=5, max_length=30, pattern=r"^\+?[0-9 ()-]+$")
    email: Optional[str] = Field(default=None, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    notes: Optional[str] = Field(default=None, max_length=500)
