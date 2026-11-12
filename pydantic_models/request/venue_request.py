from datetime import datetime

from pydantic import BaseModel, Field


class VenueRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    address: str = Field(min_length=1, max_length=255)
    booking_time: datetime
    max_tables: int = Field(ge=1, le=200)
    max_guests: int = Field(ge=1, le=5000)
