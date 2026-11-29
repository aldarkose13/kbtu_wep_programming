from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import select

from orm.models import MenuItem, Registration, Table
from pydantic_models.request.menu_item_request import MenuSelectionRequest
from pydantic_models.request.patch_request import RegistrationPatch
from pydantic_models.request.registration_request import RegistrationRequest
from pydantic_models.request.table_request import AssignTableRequest
from pydantic_models.response.registration_out import RegistrationOut
from routers.common import DbSession, commit_or_500, ensure_fits, merge_patch
from security import AUTH

router = APIRouter(
    prefix="/registration",
    tags=["registration"],
    dependencies=AUTH,  # guest data is private: every route requires a token
)


def get_or_404(db: DbSession, registration_id: int) -> Registration:
    row = db.get(Registration, registration_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Registration with id {registration_id} not found")
    return row


@router.get("/", response_model=list[RegistrationOut])
def list_registrations(db: DbSession):
    return db.scalars(select(Registration).order_by(Registration.id)).all()


@router.get("/coming", response_model=list[RegistrationOut])
def list_registrations_coming(db: DbSession):
    return db.scalars(select(Registration).where(Registration.attending == True).order_by(Registration.id)).all()


@router.get("/{registration_id}", response_model=RegistrationOut)
def get_registration(registration_id: int, db: DbSession):
    return get_or_404(db, registration_id)


@router.post("/", status_code=201, response_model=RegistrationOut)
def create_registration(request: RegistrationRequest, db: DbSession):
    row = Registration(**request.model_dump())
    db.add(row)
    commit_or_500(db)
    db.refresh(row)
    return row


@router.put("/{registration_id}", response_model=RegistrationOut)
def update_registration(registration_id: int, request: RegistrationRequest, db: DbSession):
    row = get_or_404(db, registration_id)
    if row.table is not None:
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
        row.menu_items = []  # ...or have dishes ordered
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
    ids = set(request.menu_item_ids)
    items = db.scalars(select(MenuItem).where(MenuItem.id.in_(ids)).order_by(MenuItem.id)).all()
    missing = ids - {item.id for item in items}
    if missing:
        raise HTTPException(status_code=404, detail=f"Menu item with id {min(missing)} not found")
    if items and not row.attending:
        raise HTTPException(status_code=409, detail="Guest is not attending and cannot choose dishes")
    row.menu_items = list(items)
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
