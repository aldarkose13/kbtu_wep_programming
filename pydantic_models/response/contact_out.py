from datetime import datetime

from pydantic import BaseModel, ConfigDict


class ContactOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    registration_id: int
    phone: str
    email: str | None = None
    notes: str | None = None
    created_at: datetime
