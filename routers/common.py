import logging
import math
from dataclasses import dataclass
from typing import Annotated, Literal

from fastapi import Depends, HTTPException, Query
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, ValidationError
from sqlalchemy import Select, func, select
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from orm.database import get_db

logger = logging.getLogger(__name__)

DbSession = Annotated[Session, Depends(get_db)]


@dataclass
class PageParams:
    page: int
    limit: int
    order: Literal["asc", "desc"]


def page_params(
    page: Annotated[int, Query(ge=1, description="Page number, from 1")] = 1,
    limit: Annotated[int, Query(ge=1, le=100, description="Items per page (max 100)")] = 10,
    order: Annotated[Literal["asc", "desc"], Query(description="Sort direction")] = "asc",
) -> PageParams:
    return PageParams(page=page, limit=limit, order=order)


Paging = Annotated[PageParams, Depends(page_params)]

# Query parameter for free-text search, shared by all list endpoints.
Search = Annotated[str | None, Query(max_length=100, description="Case-insensitive text search")]


def paginate(db: Session, stmt: Select, params: PageParams, sort_column, id_column) -> dict:
    """Apply sorting (ties broken by id) and paging to `stmt`, and count all matches."""
    total = db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery()))
    direction = sort_column.desc() if params.order == "desc" else sort_column.asc()
    stmt = stmt.order_by(direction, id_column).offset((params.page - 1) * params.limit).limit(params.limit)
    return {
        "items": db.scalars(stmt).all(),
        "total": total,
        "page": params.page,
        "limit": params.limit,
        "pages": max(1, math.ceil(total / params.limit)),
    }


def ensure_fits(table, extra_seats: int) -> None:
    """Raise 409 if `extra_seats` more people would exceed the table's capacity."""
    if table.seats_taken + extra_seats > table.capacity:
        raise HTTPException(
            status_code=409,
            detail=(
                f"Table '{table.name}' has {table.capacity - table.seats_taken} free seat(s); "
                f"{extra_seats} requested"
            ),
        )


def merge_patch(model: type[BaseModel], row, patch: BaseModel) -> BaseModel:
    """Overlay the fields sent in `patch` on `row` and validate the result as a full `model`."""
    data = {field: getattr(row, field) for field in model.model_fields}
    data.update(patch.model_dump(exclude_unset=True))
    try:
        return model(**data)
    except ValidationError as error:
        raise RequestValidationError(
            error.errors(include_url=False, include_context=False, include_input=False)
        )


def commit_or_500(db: Session) -> None:
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        logger.exception("Integrity error on commit")
        raise HTTPException(status_code=409, detail="Conflict: value violates a uniqueness or reference constraint")
    except SQLAlchemyError:
        db.rollback()
        logger.exception("Database commit failed")
        raise HTTPException(status_code=500, detail="Database error")

