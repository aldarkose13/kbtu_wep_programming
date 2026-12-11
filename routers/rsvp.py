"""The logged-in user's own RSVP. This is all a guest account can change.

Seating stays with the organizers: a guest sees their table but cannot pick it.
"""
from fastapi import APIRouter, HTTPException, Response

from orm.models import ContactInfo, Registration
from pydantic_models.request.registration_request import RegistrationRequest
from pydantic_models.request.rsvp_request import RsvpRequest
from pydantic_models.response.registration_out import RegistrationOut
from routers.common import DbSession, commit_or_500
from routers.registration import apply_details, apply_menu
from security import CurrentUser

router = APIRouter(prefix="/rsvp", tags=["rsvp (own)"])


def own_or_404(user) -> Registration:
    if user.registration is None:
        raise HTTPException(status_code=404, detail="You have not RSVPed yet")
    return user.registration


@router.get("", response_model=RegistrationOut)
def get_my_rsvp(user: CurrentUser):
    return own_or_404(user)


@router.put("", response_model=RegistrationOut, responses={201: {"model": RegistrationOut}})
def save_my_rsvp(request: RsvpRequest, user: CurrentUser, db: DbSession, response: Response):
    """Create (201) or replace (200) your RSVP, dishes and contact details in one step."""
    row = user.registration
    created = row is None
    if created:
        row = Registration(user_id=user.id, name="", surname="", attending=False, amount_of_people=0)
        db.add(row)

    details = RegistrationRequest(**request.model_dump(include=set(RegistrationRequest.model_fields)))
    apply_details(row, details)
    apply_menu(db, row, request.menu_item_ids if row.attending else [])

    if request.contact is None:
        row.contact = None  # delete-orphan removes the old row
    elif row.contact is None:
        row.contact = ContactInfo(**request.contact.model_dump())
    else:
        for field, value in request.contact.model_dump().items():
            setattr(row.contact, field, value)

    commit_or_500(db)
    db.refresh(row)
    response.status_code = 201 if created else 200
    return row


@router.delete("", status_code=204)
def cancel_my_rsvp(user: CurrentUser, db: DbSession):
    db.delete(own_or_404(user))
    commit_or_500(db)
    return Response(status_code=204)
