"""PATCH bodies: every field is optional and only the fields sent are changed.

The merged result is re-validated with the matching full (PUT) model, so the
rules live in one place.
"""
from typing import Any

from pydantic import BaseModel, ConfigDict


class PatchBody(BaseModel):
    model_config = ConfigDict(extra="forbid")


class RegistrationPatch(PatchBody):
    name: Any = None
    surname: Any = None
    attending: Any = None
    amount_of_people: Any = None


class TablePatch(PatchBody):
    name: Any = None
    capacity: Any = None
    venue_id: Any = None


class VenuePatch(PatchBody):
    name: Any = None
    address: Any = None
    booking_time: Any = None
    max_tables: Any = None
    max_guests: Any = None


class MenuItemPatch(PatchBody):
    name: Any = None
    course: Any = None
    is_vegetarian: Any = None


class ContactPatch(PatchBody):
    registration_id: Any = None
    phone: Any = None
    email: Any = None
    notes: Any = None
