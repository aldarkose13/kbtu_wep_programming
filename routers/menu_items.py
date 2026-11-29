from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import select

from orm.models import MenuItem
from pydantic_models.request.menu_item_request import MenuItemRequest
from pydantic_models.request.patch_request import MenuItemPatch
from pydantic_models.response.menu_item_out import MenuItemOut
from routers.common import DbSession, commit_or_500, merge_patch
from security import AUTH

router = APIRouter(prefix="/menu-items", tags=["menu-items"])


def get_menu_item_or_404(db: DbSession, item_id: int) -> MenuItem:
    row = db.get(MenuItem, item_id)
    if row is None:
        raise HTTPException(status_code=404, detail=f"Menu item with id {item_id} not found")
    return row


@router.get("/", response_model=list[MenuItemOut])
def list_menu_items(db: DbSession):
    return db.scalars(select(MenuItem).order_by(MenuItem.id)).all()


@router.get("/{item_id}", response_model=MenuItemOut)
def get_menu_item(item_id: int, db: DbSession):
    return get_menu_item_or_404(db, item_id)


@router.post("/", status_code=201, response_model=MenuItemOut, dependencies=AUTH)
def create_menu_item(request: MenuItemRequest, db: DbSession):
    row = MenuItem(**request.model_dump())
    db.add(row)
    commit_or_500(db)
    db.refresh(row)
    return row


@router.put("/{item_id}", response_model=MenuItemOut, dependencies=AUTH)
def update_menu_item(item_id: int, request: MenuItemRequest, db: DbSession):
    row = get_menu_item_or_404(db, item_id)
    for field, value in request.model_dump().items():
        setattr(row, field, value)
    commit_or_500(db)
    db.refresh(row)
    return row


@router.patch("/{item_id}", response_model=MenuItemOut, dependencies=AUTH)
def patch_menu_item(item_id: int, patch: MenuItemPatch, db: DbSession):
    row = get_menu_item_or_404(db, item_id)
    return update_menu_item(item_id, merge_patch(MenuItemRequest, row, patch), db)


@router.delete("/{item_id}", status_code=204, dependencies=AUTH)
def delete_menu_item(item_id: int, db: DbSession):
    """Also removes the dish from every guest's selection."""
    row = get_menu_item_or_404(db, item_id)
    db.delete(row)
    commit_or_500(db)
    return Response(status_code=204)
