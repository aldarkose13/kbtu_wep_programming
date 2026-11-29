"""add users, contact_infos (1-1), menu_items and registration_menu_items (M-N)

Revision ID: c3d4e5f6a7b8
Revises: b2c3d4e5f6a7
Create Date: 2026-11-29 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'c3d4e5f6a7b8'
down_revision: Union[str, Sequence[str], None] = 'b2c3d4e5f6a7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def created_at() -> sa.Column:
    return sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False)


def upgrade() -> None:
    op.create_table('users',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('username', sa.String(length=50), nullable=False, unique=True),
        sa.Column('password_hash', sa.String(length=100), nullable=False),
        sa.Column('token_version', sa.Integer(), server_default='0', nullable=False),
        created_at(),
    )
    op.create_table('contact_infos',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('registration_id', sa.Integer(),
                  sa.ForeignKey('registrations.id', ondelete='CASCADE'), nullable=False, unique=True),
        sa.Column('phone', sa.String(length=30), nullable=False),
        sa.Column('email', sa.String(length=254), nullable=True),
        sa.Column('notes', sa.String(length=500), nullable=True),
        created_at(),
    )
    op.create_table('menu_items',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('name', sa.String(length=100), nullable=False, unique=True),
        sa.Column('course', sa.String(length=20), nullable=False),
        sa.Column('is_vegetarian', sa.Boolean(), nullable=False),
        created_at(),
    )
    op.create_table('registration_menu_items',
        sa.Column('registration_id', sa.Integer(),
                  sa.ForeignKey('registrations.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('menu_item_id', sa.Integer(),
                  sa.ForeignKey('menu_items.id', ondelete='CASCADE'), primary_key=True),
    )


def downgrade() -> None:
    op.drop_table('registration_menu_items')
    op.drop_table('menu_items')
    op.drop_table('contact_infos')
    op.drop_table('users')
