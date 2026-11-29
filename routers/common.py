import logging
from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, ValidationError
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from sqlalchemy.orm import Session

from orm.database import get_db

logger = logging.getLogger(__name__)

DbSession = Annotated[Session, Depends(get_db)]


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

