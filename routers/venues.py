from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import select

from orm.models import Table, Venue
from pydantic_models.request.venue_request import VenueRequest
from pydantic_models.request.patch_request import VenuePatch
from pydantic_models.response.table_out import TableOut
from pydantic_models.response.venue_out import VenueOut
from routers.common import DbSession, commit_or_500, merge_patch
from security import AUTH

router = APIRouter(
    prefix="/venues",
    tags=["venues"],
)


def get_venue_or_404(db: DbSession, venue_id: int) -> Venue:
    row = db.get(Venue, venue_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Venue with id {venue_id} not found")
    return row


@router.get("/", response_model=list[VenueOut])
def list_venues(db: DbSession):
    return db.scalars(select(Venue).order_by(Venue.id)).all()


@router.get("/{venue_id}", response_model=VenueOut)
def get_venue(venue_id: int, db: DbSession):
    return get_venue_or_404(db, venue_id)


@router.get("/{venue_id}/tables", response_model=list[TableOut])
def list_venue_tables(venue_id: int, db: DbSession):
    venue = get_venue_or_404(db, venue_id)
    return sorted(venue.tables, key=lambda t: t.id)


@router.post("/", status_code=201, response_model=VenueOut, dependencies=AUTH)
def create_venue(request: VenueRequest, db: DbSession):
    row = Venue(**request.model_dump())
    db.add(row)
    commit_or_500(db)
    db.refresh(row)
    return row


@router.put("/{venue_id}", response_model=VenueOut, dependencies=AUTH)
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


@router.patch("/{venue_id}", response_model=VenueOut, dependencies=AUTH)
def patch_venue(venue_id: int, patch: VenuePatch, db: DbSession):
    row = get_venue_or_404(db, venue_id)
    return update_venue(venue_id, merge_patch(VenueRequest, row, patch), db)


@router.delete("/{venue_id}", status_code=204, dependencies=AUTH)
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
