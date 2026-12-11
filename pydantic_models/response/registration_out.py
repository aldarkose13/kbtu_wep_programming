from datetime import datetime
from pydantic import BaseModel, ConfigDict

from pydantic_models.response.contact_out import ContactOut


class RegistrationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    surname: str
    attending: bool
    amount_of_people: int
    created_at: datetime
    table_id: int | None = None
    table_name: str | None = None
    user_id: int | None = None  # set when a guest account owns this RSVP
    contact: ContactOut | None = None
    menu_item_ids: list[int] = []