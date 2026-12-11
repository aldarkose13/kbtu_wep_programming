"""All RSVPs, for organizers and admins. Guests manage their own RSVP through /rsvp."""
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from orm.models import MenuItem, Registration, Table
from pydantic_models.request.menu_item_request import MenuSelectionRequest
from pydantic_models.request.patch_request import RegistrationPatch
from pydantic_models.request.registration_request import RegistrationRequest
from pydantic_models.request.table_request import AssignTableRequest
from pydantic_models.response.page import Page
from pydantic_models.response.registration_out import RegistrationOut
from routers.common import DbSession, Paging, Search, commit_or_500, ensure_fits, merge_patch, paginate
from security import ORGANIZER

router = APIRouter(
    prefix="/registration",
    tags=["registration"],
    dependencies=ORGANIZER,  # guest data is private: organizers and admins only
)

SORT_COLUMNS = {
    "id": Registration.id,
    "name": Registration.name,
    "surname": Registration.surname,
    "amount_of_people": Registration.amount_of_people,
    "created_at": Registration.created_at,
}


# ---------- rules shared with /rsvp ----------

def apply_details(row: Registration, request: RegistrationRequest) -> None:
    """Copy name, attendance and party size onto `row`, keeping seating consistent (409 if it cannot)."""
    if row.table is not None and request.attending:
        # the new party size must still fit at the guest's current table
        others = row.table.seats_taken - row.amount_of_people
        if others + request.amount_of_people > row.table.capacity:
            raise HTTPException(
                status_code=409,
                detail=f"Table '{row.table.name}' cannot fit {request.amount_of_people} guest(s)",
            )
    for field, value in request.model_dump().items():
        setattr(row, field, value)
    if not row.attending:
        row.table_id = None  # a guest who is not coming should not hold a seat
        row.table = None
        row.menu_items = []  # ...or have dishes ordered


def apply_menu(db: Session, row: Registration, menu_item_ids: list[int]) -> None:
    """Replace the guest's dish selection (404 for unknown dishes, 409 if not attending)."""
    ids = set(menu_item_ids)
    items = db.scalars(select(MenuItem).where(MenuItem.id.in_(ids)).order_by(MenuItem.id)).all()
    missing = ids - {item.id for item in items}
    if missing:
        raise HTTPException(status_code=404, detail=f"Menu item with id {min(missing)} not found")
    if items and not row.attending:
        raise HTTPException(status_code=409, detail="Guest is not attending and cannot choose dishes")
    row.menu_items = list(items)


def get_or_404(db: DbSession, registration_id: int) -> Registration:
    row = db.get(Registration, registration_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Registration with id {registration_id} not found")
    return row


# ---------- routes ----------

@router.get("/", response_model=Page[RegistrationOut])
def list_registrations(
    db: DbSession,
    paging: Paging,
    search: Search = None,
    attending: Annotated[bool | None, Query(description="Only guests who are (not) coming")] = None,
    seated: Annotated[bool | None, Query(description="Only guests with (without) a table")] = None,
    table_id: Annotated[int | None, Query(ge=1, description="Only guests at this table")] = None,
    sort: Annotated[Literal["id", "name", "surname", "amount_of_people", "created_at"], Query()] = "id",
):
    stmt = select(Registration)
    if search:
        full_name = func.concat(Registration.name, " ", Registration.surname)
        stmt = stmt.where(full_name.icontains(search.strip(), autoescape=True))
    if attending is not None:
        stmt = stmt.where(Registration.attending == attending)
    if seated is not None:
        stmt = stmt.where(Registration.table_id.is_not(None) if seated else Registration.table_id.is_(None))
    if table_id is not None:
        stmt = stmt.where(Registration.table_id == table_id)
    return paginate(db, stmt, paging, SORT_COLUMNS[sort], Registration.id)


@router.get("/{registration_id}", response_model=RegistrationOut)
def get_registration(registration_id: int, db: DbSession):
    return get_or_404(db, registration_id)


@router.post("/", status_code=201, response_model=RegistrationOut)
def create_registration(request: RegistrationRequest, db: DbSession):
    """An RSVP entered by an organizer (e.g. taken by phone); it belongs to no account."""
    row = Registration(**request.model_dump())
    db.add(row)
    commit_or_500(db)
    db.refresh(row)
    return row


@router.put("/{registration_id}", response_model=RegistrationOut)
def update_registration(registration_id: int, request: RegistrationRequest, db: DbSession):
    row = get_or_404(db, registration_id)
    apply_details(row, request)
    commit_or_500(db)
    db.refresh(row)
    return row


@router.patch("/{registration_id}", response_model=RegistrationOut)
def patch_registration(registration_id: int, patch: RegistrationPatch, db: DbSession):
    row = get_or_404(db, registration_id)
    return update_registration(registration_id, merge_patch(RegistrationRequest, row, patch), db)


@router.put("/{registration_id}/menu-items", response_model=RegistrationOut)
def set_menu_items(registration_id: int, request: MenuSelectionRequest, db: DbSession):
    """Replace the guest's dish selection. An empty list clears it."""
    row = get_or_404(db, registration_id)
    apply_menu(db, row, request.menu_item_ids)
    commit_or_500(db)
    db.refresh(row)
    return row


@router.patch("/{registration_id}/table", response_model=RegistrationOut)
def assign_table(registration_id: int, request: AssignTableRequest, db: DbSession):
    """Seat a registration at a table, or pass `{"table_id": null}` to un-seat it."""
    row = get_or_404(db, registration_id)
    if request.table_id is None:
        row.table_id = None
    else:
        table = db.get(Table, request.table_id)
        if table is None:
            raise HTTPException(status_code=404, detail=f"Table with id {request.table_id} not found")
        if not row.attending:
            raise HTTPException(status_code=409, detail="Guest is not attending and cannot be seated")
        if row.table_id != table.id:
            ensure_fits(table, row.amount_of_people)
        row.table_id = table.id
    commit_or_500(db)
    db.refresh(row)
    return row


@router.delete("/{registration_id}", status_code=204)
def delete_registration(registration_id: int, db: DbSession):
    row = get_or_404(db, registration_id)
    db.delete(row)
    commit_or_500(db)
    return Response(status_code=204)
