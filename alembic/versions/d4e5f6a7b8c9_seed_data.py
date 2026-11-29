"""seed at least 10 records into every table

Revision ID: d4e5f6a7b8c9
Revises: c3d4e5f6a7b8
Create Date: 2026-11-29 12:30:00.000000

Seed rows are only linked to other seed rows, so data already in the database
is left untouched.
"""
import os
from datetime import datetime
from typing import Sequence, Union

from alembic import op
import bcrypt
import sqlalchemy as sa


revision: str = 'd4e5f6a7b8c9'
down_revision: Union[str, Sequence[str], None] = 'c3d4e5f6a7b8'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


USERNAMES = ["demo_aigerim", "demo_daniyar", "demo_madina", "demo_arman", "demo_dana",
             "demo_timur", "demo_aliya", "demo_nurlan", "demo_kamila", "demo_yerlan"]

VENUES = [  # name, address
    ("Grand Hall", "1 Abay Ave, Almaty"), ("Silk Road Palace", "24 Dostyk Ave, Almaty"),
    ("Altyn Orda", "5 Satpayev St, Almaty"), ("Mountain View", "112 Medeu Rd, Almaty"),
    ("Riverside Garden", "9 Kabanbay Batyr Ave, Astana"), ("White Yurt", "31 Turan Ave, Astana"),
    ("Royal Tulip", "7 Tauke Khan Ave, Shymkent"), ("Steppe Pavilion", "18 Bukhar Zhyrau Ave, Karaganda"),
    ("Caspian Breeze", "3 Seaside Blvd, Aktau"), ("Apple Orchard", "56 Al-Farabi Ave, Almaty"),
]

TABLES = ["Rose", "Tulip", "Lily", "Orchid", "Peony", "Jasmine", "Iris", "Violet", "Magnolia", "Lavender"]

GUESTS = [  # name, surname, party size (0 = not attending)
    ("Aruzhan", "Bekova", 2), ("Nursultan", "Akhmetov", 1), ("Zhanel", "Serikova", 3),
    ("Alikhan", "Zhumabek", 2), ("Dilnaz", "Omarova", 1), ("Sanzhar", "Kairatov", 4),
    ("Asel", "Tulegenova", 2), ("Bekzat", "Rakhimov", 1), ("Inkar", "Suleimen", 2),
    ("Ruslan", "Iskakov", 3), ("Malika", "Nurpeis", 1), ("Adilet", "Mukanov", 0),
]

MENU = [  # name, course, vegetarian
    ("Achichuk salad", "starter", True), ("Kazy platter", "starter", False),
    ("Baursaks", "starter", True), ("Beshbarmak", "main", False),
    ("Lamb plov", "main", False), ("Vegetable lagman", "main", True),
    ("Wedding cake", "dessert", True), ("Chak-chak", "dessert", True),
    ("Kumis", "drink", True), ("Pomegranate juice", "drink", True),
]


def insert(table_name: str, **values) -> int:
    table = sa.table(table_name, sa.column('id'), *(sa.column(key) for key in values))
    return op.get_bind().execute(sa.insert(table).values(**values).returning(table.c.id)).scalar_one()


def unused_name(table_name: str, name: str) -> str:
    """`tables.name` and `menu_items.name` are unique: step around existing rows."""
    taken = set(op.get_bind().execute(sa.text(f"SELECT name FROM {table_name}")).scalars())
    while name in taken:
        name += " (demo)"
    return name


def upgrade() -> None:
    # No password is hardcoded: without SEED_USER_PASSWORD the demo users get a random one.
    password = os.environ.get("SEED_USER_PASSWORD") or os.urandom(24).hex()
    for username in USERNAMES:
        password_hash = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
        insert('users', username=username, password_hash=password_hash)

    venue_ids = [
        insert('venues', name=name, address=address, booking_time=datetime(2027, 6, i + 1, 18, 0),
               max_tables=20, max_guests=200)
        for i, (name, address) in enumerate(VENUES)
    ]

    table_ids = [
        insert('tables', name=unused_name('tables', name), capacity=8, venue_id=venue_ids[i])
        for i, name in enumerate(TABLES)
    ]

    guest_ids = [
        insert('registrations', name=name, surname=surname, attending=party > 0,
               amount_of_people=party, table_id=table_ids[i % len(table_ids)] if party else None)
        for i, (name, surname, party) in enumerate(GUESTS)
    ]

    for i, (guest_id, (name, surname, _)) in enumerate(zip(guest_ids, GUESTS)):
        insert('contact_infos', registration_id=guest_id, phone=f"+7 700 000 00 {i + 1:02d}",
               email=f"{name}.{surname}@example.com".lower(),
               notes="No nuts, please" if i % 4 == 0 else None)

    menu_ids = [
        insert('menu_items', name=unused_name('menu_items', name), course=course, is_vegetarian=vegetarian)
        for name, course, vegetarian in MENU
    ]

    links = sa.table('registration_menu_items', sa.column('registration_id'), sa.column('menu_item_id'))
    attending = [guest_id for guest_id, guest in zip(guest_ids, GUESTS) if guest[2]]
    op.bulk_insert(links, [
        {"registration_id": guest_id, "menu_item_id": menu_ids[(i + offset) % len(menu_ids)]}
        for i, guest_id in enumerate(attending)
        for offset in (0, 3)
    ])


def downgrade() -> None:
    """Removes the seeded rows, matched by their known values."""
    bind = op.get_bind()

    def delete(sql: str, values: list) -> None:
        bind.execute(sa.text(sql).bindparams(sa.bindparam("v", expanding=True)), {"v": values})

    delete("DELETE FROM users WHERE username IN :v", USERNAMES)
    delete("DELETE FROM registrations WHERE name || ' ' || surname IN :v",
           [f"{name} {surname}" for name, surname, _ in GUESTS])
    delete("DELETE FROM menu_items WHERE name IN :v", [item[0] for item in MENU])
    delete("DELETE FROM tables WHERE name IN :v", TABLES)
    delete("DELETE FROM venues WHERE address IN :v AND id NOT IN "
           "(SELECT venue_id FROM tables WHERE venue_id IS NOT NULL)", [v[1] for v in VENUES])
