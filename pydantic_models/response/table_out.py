from datetime import datetime
from pydantic import BaseModel, ConfigDict


class TableOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    capacity: int
    seats_taken: int
    created_at: datetime
    venue_id: int | None = None
