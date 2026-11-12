from datetime import datetime
from pydantic import BaseModel, ConfigDict


class VenueOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    address: str
    booking_time: datetime
    max_tables: int
    max_guests: int
    tables_count: int
    capacity_used: int
    created_at: datetime
