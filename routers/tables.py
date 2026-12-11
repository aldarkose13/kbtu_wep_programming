"""Tables: public to read; organizers and admins manage them and see who sits where."""
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Response
from sqlalchemy import func, select

from orm.models import Registration, Table, Venue
from pydantic_models.request.table_request import TableRequest
from pydantic_models.request.patch_request import TablePatch
from pydantic_models.response.registration_out import RegistrationOut
from pydantic_models.response.page import Page
from pydantic_models.response.table_out import TableOut
from routers.common import DbSession, Paging, Search, commit_or_500, merge_patch, paginate
from security import ORGANIZER

router = APIRouter(
    prefix="/tables",
    tags=["tables"],
)

SORT_COLUMNS = {"id": Table.id, "name": Table.name, "capacity": Table.capacity, "created_at": Table.created_at}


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


@router.get("/", response_model=Page[TableOut])
def list_tables(
    db: DbSession,
    paging: Paging,
    search: Search = None,
    venue_id: Annotated[int | None, Query(ge=1, description="Only tables in this venue")] = None,
    placed: Annotated[bool | None, Query(description="Only tables that are (not) in a venue")] = None,
    available: Annotated[bool | None, Query(description="Only tables with (without) free seats")] = None,
    sort: Annotated[Literal["id", "name", "capacity", "created_at"], Query()] = "id",
):
    stmt = select(Table)
    if search:
        stmt = stmt.where(Table.name.icontains(search.strip(), autoescape=True))
    if venue_id is not None:
        stmt = stmt.where(Table.venue_id == venue_id)
    if placed is not None:
        stmt = stmt.where(Table.venue_id.is_not(None) if placed else Table.venue_id.is_(None))
    if available is not None:
        seats_taken = (
            select(func.coalesce(func.sum(Registration.amount_of_people), 0))
            .where(Registration.table_id == Table.id)
            .scalar_subquery()
        )
        stmt = stmt.where(seats_taken < Table.capacity if available else seats_taken >= Table.capacity)
    return paginate(db, stmt, paging, SORT_COLUMNS[sort], Table.id)


@router.get("/{table_id}", response_model=TableOut)
def get_table(table_id: int, db: DbSession):
    return get_table_or_404(db, table_id)


@router.get("/{table_id}/registrations", response_model=list[RegistrationOut], dependencies=ORGANIZER)
def list_table_registrations(table_id: int, db: DbSession):
    table = get_table_or_404(db, table_id)
    return sorted(table.registrations, key=lambda r: r.id)


@router.post("/", status_code=201, response_model=TableOut, dependencies=ORGANIZER)
def create_table(request: TableRequest, db: DbSession):
    check_venue_fit(db, request.venue_id, request.capacity)
    row = Table(**request.model_dump())
    db.add(row)
    commit_or_500(db)
    db.refresh(row)
    return row


@router.put("/{table_id}", response_model=TableOut, dependencies=ORGANIZER)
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


@router.patch("/{table_id}", response_model=TableOut, dependencies=ORGANIZER)
def patch_table(table_id: int, patch: TablePatch, db: DbSession):
    row = get_table_or_404(db, table_id)
    return update_table(table_id, merge_patch(TableRequest, row, patch), db)


@router.delete("/{table_id}", status_code=204, dependencies=ORGANIZER)
def delete_table(table_id: int, db: DbSession):
    """Deletes the table; its guests stay registered but become unassigned (table_id = null)."""
    row = get_table_or_404(db, table_id)
    db.delete(row)
    commit_or_500(db)
    return Response(status_code=204)
