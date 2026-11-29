from datetime import datetime

from pydantic import BaseModel, ConfigDict


class MenuItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    course: str
    is_vegetarian: bool
    created_at: datetime
