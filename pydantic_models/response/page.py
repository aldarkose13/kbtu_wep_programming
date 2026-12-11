from typing import Generic, TypeVar

from pydantic import BaseModel

T = TypeVar("T")


class Page(BaseModel, Generic[T]):
    """One page of a list endpoint. `pages` is at least 1, even when `total` is 0."""
    items: list[T]
    total: int
    page: int
    limit: int
    pages: int
