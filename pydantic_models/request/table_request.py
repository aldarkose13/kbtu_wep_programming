from typing import Optional

from pydantic import BaseModel, Field


class TableRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    capacity: int = Field(ge=1, le=50)
    venue_id: Optional[int] = Field(default=None, ge=1)


class AssignTableRequest(BaseModel):
    """Body of PATCH /registration/{id}/table. `null` removes the guest from their table."""
    table_id: Optional[int] = Field(default=None, ge=1)
