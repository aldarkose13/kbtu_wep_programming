"""Venues: public to read; organizers and admins manage them."""
from datetime import datetime
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Response
from sqlalchemy import or_, select

from orm.models import Table, Venue
from pydantic_models.request.venue_request import VenueRequest
from pydantic_models.request.patch_request import VenuePatch
from pydantic_models.response.page import Page
from pydantic_models.response.table_out import TableOut
from pydantic_models.response.venue_out import VenueOut
from routers.common import DbSession, Paging, Search, commit_or_500, merge_patch, paginate
from security import ORGANIZER

router = APIRouter(
    prefix="/venues",
    tags=["venues"],
)

SORT_COLUMNS = {
    "id": Venue.id, "name": Venue.name, "booking_time": Venue.booking_time,
    "max_guests": Venue.max_guests, "created_at": Venue.created_at,
}


def get_venue_or_404(db: DbSession, venue_id: int) -> Venue:
    row = db.get(Venue, venue_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Venue with id {venue_id} not found")
    return row


@router.get("/", response_model=Page[VenueOut])
def list_venues(
    db: DbSession,
    paging: Paging,
    search: Search = None,
    booked_from: Annotated[datetime | None, Query(description="Booking time on or after (ISO 8601)")] = None,
    booked_to: Annotated[datetime | None, Query(description="Booking time on or before (ISO 8601)")] = None,
    min_guests: Annotated[int | None, Query(ge=1, description="Only venues for at least this many guests")] = None,
    sort: Annotated[Literal["id", "name", "booking_time", "max_guests", "created_at"], Query()] = "id",
):
    stmt = select(Venue)
    if search:
        term = search.strip()
        stmt = stmt.where(or_(Venue.name.icontains(term, autoescape=True),
                              Venue.address.icontains(term, autoescape=True)))
    if booked_from is not None:
        stmt = stmt.where(Venue.booking_time >= booked_from)
    if booked_to is not None:
        stmt = stmt.where(Venue.booking_time <= booked_to)
    if min_guests is not None:
        stmt = stmt.where(Venue.max_guests >= min_guests)
    return paginate(db, stmt, paging, SORT_COLUMNS[sort], Venue.id)


@router.get("/{venue_id}", response_model=VenueOut)
def get_venue(venue_id: int, db: DbSession):
    return get_venue_or_404(db, venue_id)


@router.get("/{venue_id}/tables", response_model=list[TableOut])
def list_venue_tables(venue_id: int, db: DbSession):
    venue = get_venue_or_404(db, venue_id)
    return sorted(venue.tables, key=lambda t: t.id)


@router.post("/", status_code=201, response_model=VenueOut, dependencies=ORGANIZER)
def create_venue(request: VenueRequest, db: DbSession):
    row = Venue(**request.model_dump())
    db.add(row)
    commit_or_500(db)
    db.refresh(row)
    return row


@router.put("/{venue_id}", response_model=VenueOut, dependencies=ORGANIZER)
def update_venue(venue_id: int, request: VenueRequest, db: DbSession):
    row = get_venue_or_404(db, venue_id)
    if request.max_tables < row.tables_count:
        raise HTTPException(
            status_code=409,
            detail=f"Cannot reduce max_tables to {request.max_tables}: venue already has {row.tables_count} tables",
        )
    if request.max_guests < row.capacity_used:
        raise HTTPException(
            status_code=409,
            detail=f"Cannot reduce max_guests to {request.max_guests}: tables already use {row.capacity_used} seats",
        )
    for field, value in request.model_dump().items():
        setattr(row, field, value)
    commit_or_500(db)
    db.refresh(row)
    return row


@router.patch("/{venue_id}", response_model=VenueOut, dependencies=ORGANIZER)
def patch_venue(venue_id: int, patch: VenuePatch, db: DbSession):
    row = get_venue_or_404(db, venue_id)
    return update_venue(venue_id, merge_patch(VenueRequest, row, patch), db)


@router.delete("/{venue_id}", status_code=204, dependencies=ORGANIZER)
def delete_venue(venue_id: int, db: DbSession):
    """Refuses (409) to delete a venue that still has tables."""
    row = get_venue_or_404(db, venue_id)
    if row.tables:
        raise HTTPException(
            status_code=409,
            detail=f"Venue has {row.tables_count} table(s); move or delete them first",
        )
    db.delete(row)
    commit_or_500(db)
    return Response(status_code=204)
