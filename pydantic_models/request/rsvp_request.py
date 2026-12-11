from typing import Optional

from pydantic import BaseModel, Field

from pydantic_models.request.registration_request import RegistrationRequest


class RsvpContact(BaseModel):
    phone: str = Field(min_length=5, max_length=30, pattern=r"^\+?[0-9 ()-]+$")
    email: Optional[str] = Field(default=None, max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    notes: Optional[str] = Field(default=None, max_length=500)


class RsvpRequest(RegistrationRequest):
    """Body of PUT /rsvp: the whole RSVP of the logged-in guest in one request."""
    menu_item_ids: list[int] = Field(default_factory=list, max_length=20)
    contact: Optional[RsvpContact] = None  # null removes the contact details
