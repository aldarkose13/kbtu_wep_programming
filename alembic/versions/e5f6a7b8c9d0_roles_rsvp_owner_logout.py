"""roles, guest-owned RSVPs, server-side logout; remove seeded demo accounts

Revision ID: e5f6a7b8c9d0
Revises: d4e5f6a7b8c9
Create Date: 2026-12-11 12:00:00.000000

- users.role: guest (default) | organizer | admin
- registrations.user_id: the guest account that owns the RSVP (one per account)
- revoked_tokens: token ids ended by POST /auth/logout
- the demo_* accounts created by older versions of the seed migration are deleted,
  because demo credentials must not be shipped with the project
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'e5f6a7b8c9d0'
down_revision: Union[str, Sequence[str], None] = 'd4e5f6a7b8c9'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


DEMO_USERNAMES = ["demo_aigerim", "demo_daniyar", "demo_madina", "demo_arman", "demo_dana",
                  "demo_timur", "demo_aliya", "demo_nurlan", "demo_kamila", "demo_yerlan"]


def upgrade() -> None:
    op.add_column('users', sa.Column('role', sa.String(length=20), server_default='guest', nullable=False))
    op.create_check_constraint('ck_users_role', 'users', "role IN ('guest', 'organizer', 'admin')")

    op.add_column('registrations', sa.Column('user_id', sa.Integer(), nullable=True))
    op.create_foreign_key(
        'fk_registrations_user_id_users', 'registrations', 'users',
        ['user_id'], ['id'], ondelete='CASCADE'
    )
    op.create_unique_constraint('uq_registrations_user_id', 'registrations', ['user_id'])

    op.create_table('revoked_tokens',
        sa.Column('jti', sa.String(length=36), primary_key=True),
        sa.Column('expires_at', sa.DateTime(), nullable=False),
    )
    op.create_index('ix_revoked_tokens_expires_at', 'revoked_tokens', ['expires_at'])

    op.get_bind().execute(
        sa.text("DELETE FROM users WHERE username IN :v").bindparams(sa.bindparam("v", expanding=True)),
        {"v": DEMO_USERNAMES},
    )


def downgrade() -> None:
    op.drop_index('ix_revoked_tokens_expires_at', table_name='revoked_tokens')
    op.drop_table('revoked_tokens')
    op.drop_constraint('uq_registrations_user_id', 'registrations', type_='unique')
    op.drop_constraint('fk_registrations_user_id_users', 'registrations', type_='foreignkey')
    op.drop_column('registrations', 'user_id')
    op.drop_constraint('ck_users_role', 'users', type_='check')
    op.drop_column('users', 'role')
