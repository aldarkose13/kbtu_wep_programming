"""add tables and registrations.table_id

Revision ID: a1b2c3d4e5f6
Revises: 00468b1e06a8
Create Date: 2026-11-12 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a1b2c3d4e5f6'
down_revision: Union[str, Sequence[str], None] = '00468b1e06a8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table('tables',
    sa.Column('id', sa.Integer(), nullable=False),
    sa.Column('name', sa.String(length=100), nullable=False),
    sa.Column('capacity', sa.Integer(), nullable=False),
    sa.Column('created_at', sa.DateTime(), server_default=sa.text('now()'), nullable=False),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('name')
    )
    op.add_column('registrations', sa.Column('table_id', sa.Integer(), nullable=True))
    op.create_foreign_key(
        'fk_registrations_table_id_tables', 'registrations', 'tables',
        ['table_id'], ['id'], ondelete='SET NULL'
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint('fk_registrations_table_id_tables', 'registrations', type_='foreignkey')
    op.drop_column('registrations', 'table_id')
    op.drop_table('tables')
