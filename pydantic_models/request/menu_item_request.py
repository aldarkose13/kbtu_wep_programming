from typing import Literal

from pydantic import BaseModel, Field


class MenuItemRequest(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    course: Literal["starter", "main", "dessert", "drink"]
    is_vegetarian: bool = False


class MenuSelectionRequest(BaseModel):
    """Body of PUT /registration/{id}/menu-items. Replaces the whole selection."""
    menu_item_ids: list[int] = Field(max_length=20)
