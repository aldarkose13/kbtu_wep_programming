"""Contact details are personal data, so every route (including GET) requires a token."""
from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import select

from orm.models import ContactInfo, Registration
from pydantic_models.request.contact_request import ContactRequest
from pydantic_models.request.patch_request import ContactPatch
from pydantic_models.response.contact_out import ContactOut
from routers.common import DbSession, commit_or_500, merge_patch
from security import AUTH

router = APIRouter(prefix="/contacts", tags=["contacts"], dependencies=AUTH)


def get_contact_or_404(db: DbSession, contact_id: int) -> ContactInfo:
    row = db.get(ContactInfo, contact_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Contact with id {contact_id} not found")
    return row


def check_registration_free(db: DbSession, registration_id: int, contact_id: int | None = None) -> None:
    """One-to-one: the registration must exist and have no other contact."""
    registration = db.get(Registration, registration_id)
    if registration is None:
        raise HTTPException(status_code=404, detail=f"Registration with id {registration_id} not found")
    if registration.contact is not None and registration.contact.id != contact_id:
        raise HTTPException(status_code=409, detail="This registration already has contact info")


@router.get("/", response_model=list[ContactOut])
def list_contacts(db: DbSession):
    return db.scalars(select(ContactInfo).order_by(ContactInfo.id)).all()


@router.get("/{contact_id}", response_model=ContactOut)
def get_contact(contact_id: int, db: DbSession):
    return get_contact_or_404(db, contact_id)


@router.post("/", status_code=201, response_model=ContactOut)
def create_contact(request: ContactRequest, db: DbSession):
    check_registration_free(db, request.registration_id)
    row = ContactInfo(**request.model_dump())
    db.add(row)
    commit_or_500(db)
    db.refresh(row)
    return row


@router.put("/{contact_id}", response_model=ContactOut)
def update_contact(contact_id: int, request: ContactRequest, db: DbSession):
    row = get_contact_or_404(db, contact_id)
    check_registration_free(db, request.registration_id, contact_id=row.id)
    for field, value in request.model_dump().items():
        setattr(row, field, value)
    commit_or_500(db)
    db.refresh(row)
    return row


@router.patch("/{contact_id}", response_model=ContactOut)
def patch_contact(contact_id: int, patch: ContactPatch, db: DbSession):
    row = get_contact_or_404(db, contact_id)
    return update_contact(contact_id, merge_patch(ContactRequest, row, patch), db)


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: int, db: DbSession):
    row = get_contact_or_404(db, contact_id)
    db.delete(row)
    commit_or_500(db)
    return Response(status_code=204)
