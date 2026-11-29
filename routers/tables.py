from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import select

from orm.models import Registration, Table, Venue
from pydantic_models.request.table_request import TableRequest
from pydantic_models.request.patch_request import TablePatch
from pydantic_models.response.registration_out import RegistrationOut
from pydantic_models.response.table_out import TableOut
from routers.common import DbSession, commit_or_500, merge_patch
from security import AUTH

router = APIRouter(
    prefix="/tables",
    tags=["tables"],
)


def get_table_or_404(db: DbSession, table_id: int) -> Table:
    row = db.get(Table, table_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Table with id {table_id} not found")
    return row


def check_venue_fit(db: DbSession, venue_id: int | None, capacity: int, current: Table | None = None) -> None:
    """Validate that a table with `capacity` may live in venue `venue_id` (404 / 409 otherwise)."""
    if venue_id is None:
        return
    venue = db.get(Venue, venue_id)
    if venue is None:
        raise HTTPException(status_code=404, detail=f"Venue with id {venue_id} not found")
    already_here = current is not None and current.venue_id == venue_id
    tables_after = venue.tables_count + (0 if already_here else 1)
    if tables_after > venue.max_tables:
        raise HTTPException(
            status_code=409,
            detail=f"Venue '{venue.name}' is full: max_tables is {venue.max_tables}",
        )
    used_by_others = venue.capacity_used - (current.capacity if already_here else 0)
    if used_by_others + capacity > venue.max_guests:
        raise HTTPException(
            status_code=409,
            detail=(
                f"Venue '{venue.name}' has {venue.max_guests - used_by_others} free seat(s); "
                f"table needs {capacity}"
            ),
        )


@router.get("/", response_model=list[TableOut])
def list_tables(db: DbSession):
    return db.scalars(select(Table).order_by(Table.id)).all()


@router.get("/{table_id}", response_model=TableOut)
def get_table(table_id: int, db: DbSession):
    return get_table_or_404(db, table_id)


@router.get("/{table_id}/registrations", response_model=list[RegistrationOut], dependencies=AUTH)
def list_table_registrations(table_id: int, db: DbSession):
    table = get_table_or_404(db, table_id)
    return sorted(table.registrations, key=lambda r: r.id)


@router.post("/", status_code=201, response_model=TableOut, dependencies=AUTH)
def create_table(request: TableRequest, db: DbSession):
    check_venue_fit(db, request.venue_id, request.capacity)
    row = Table(**request.model_dump())
    db.add(row)
    commit_or_500(db)
    db.refresh(row)
    return row


@router.put("/{table_id}", response_model=TableOut, dependencies=AUTH)
def update_table(table_id: int, request: TableRequest, db: DbSession):
    row = get_table_or_404(db, table_id)
    if request.capacity < row.seats_taken:
        raise HTTPException(
            status_code=409,
            detail=f"Cannot reduce capacity to {request.capacity}: {row.seats_taken} seats are already taken",
        )
    check_venue_fit(db, request.venue_id, request.capacity, current=row)
    for field, value in request.model_dump().items():
        setattr(row, field, value)
    commit_or_500(db)
    db.refresh(row)
    return row


@router.patch("/{table_id}", response_model=TableOut, dependencies=AUTH)
def patch_table(table_id: int, patch: TablePatch, db: DbSession):
    row = get_table_or_404(db, table_id)
    return update_table(table_id, merge_patch(TableRequest, row, patch), db)


@router.delete("/{table_id}", status_code=204, dependencies=AUTH)
def delete_table(table_id: int, db: DbSession):
    """Deletes the table; its guests stay registered but become unassigned (table_id = null)."""
    row = get_table_or_404(db, table_id)
    db.delete(row)
    commit_or_500(db)
    return Response(status_code=204)
