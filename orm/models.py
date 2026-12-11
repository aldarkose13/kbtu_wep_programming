from datetime import datetime
from typing import Optional

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, func
from sqlalchemy import Table as SATable
from sqlalchemy.orm import Mapped, mapped_column, relationship

from orm.database import Base


# Association table of the many-to-many relation Registration <-> MenuItem.
registration_menu_items = SATable(
    "registration_menu_items",
    Base.metadata,
    Column("registration_id", ForeignKey("registrations.id", ondelete="CASCADE"), primary_key=True),
    Column("menu_item_id", ForeignKey("menu_items.id", ondelete="CASCADE"), primary_key=True),
)


class Venue(Base):
    __tablename__ = "venues"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    address: Mapped[str] = mapped_column(String(255))
    booking_time: Mapped[datetime] = mapped_column(DateTime)
    max_tables: Mapped[int] = mapped_column(Integer)
    max_guests: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    # One venue -> many tables. A venue that still has tables cannot be deleted
    # (enforced in the router with a 409 and by the FK's ON DELETE RESTRICT).
    tables: Mapped[list["Table"]] = relationship(back_populates="venue")

    @property
    def tables_count(self) -> int:
        return len(self.tables)

    @property
    def capacity_used(self) -> int:
        """Total seats of all tables placed in this venue."""
        return sum(t.capacity for t in self.tables)


class Table(Base):
    __tablename__ = "tables"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    capacity: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    # One table -> many registrations. Deleting a table un-seats its guests
    # (the FK is ON DELETE SET NULL, handled by the database).
    registrations: Mapped[list["Registration"]] = relationship(
        back_populates="table", passive_deletes=True
    )

    venue_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("venues.id", ondelete="RESTRICT"), nullable=True
    )
    venue: Mapped[Optional[Venue]] = relationship(back_populates="tables")

    @property
    def seats_taken(self) -> int:
        return sum(r.amount_of_people for r in self.registrations)


class Registration(Base):
    __tablename__ = "registrations"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    surname: Mapped[str] = mapped_column(String(100))
    attending: Mapped[bool] = mapped_column(Boolean)
    amount_of_people: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    table_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("tables.id", ondelete="SET NULL"), nullable=True
    )
    # Set when a guest account made this RSVP itself (one RSVP per account);
    # null for RSVPs that organizers entered by hand.
    user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), nullable=True, unique=True
    )

    table: Mapped[Optional[Table]] = relationship(back_populates="registrations")
    user: Mapped[Optional["User"]] = relationship(back_populates="registration")

    # One-to-one: contact_infos.registration_id is unique.
    contact: Mapped[Optional["ContactInfo"]] = relationship(
        back_populates="registration", cascade="all, delete-orphan", passive_deletes=True
    )
    # Many-to-many: the dishes this guest has chosen.
    menu_items: Mapped[list["MenuItem"]] = relationship(
        secondary=registration_menu_items, back_populates="registrations", order_by="MenuItem.id"
    )

    @property
    def menu_item_ids(self) -> list[int]:
        return [item.id for item in self.menu_items]

    @property
    def table_name(self) -> Optional[str]:
        return self.table.name if self.table else None


class ContactInfo(Base):
    __tablename__ = "contact_infos"
    id: Mapped[int] = mapped_column(primary_key=True)
    registration_id: Mapped[int] = mapped_column(
        ForeignKey("registrations.id", ondelete="CASCADE"), unique=True
    )
    phone: Mapped[str] = mapped_column(String(30))
    email: Mapped[Optional[str]] = mapped_column(String(254), nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    registration: Mapped[Registration] = relationship(back_populates="contact")


class MenuItem(Base):
    __tablename__ = "menu_items"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100), unique=True)
    course: Mapped[str] = mapped_column(String(20))
    is_vegetarian: Mapped[bool] = mapped_column(Boolean)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    registrations: Mapped[list[Registration]] = relationship(
        secondary=registration_menu_items, back_populates="menu_items"
    )


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(50), unique=True)
    password_hash: Mapped[str] = mapped_column(String(100))
    # guest < organizer < admin (see security.ROLES). Everyone signs up as a guest.
    role: Mapped[str] = mapped_column(String(20), server_default="guest")
    token_version: Mapped[int] = mapped_column(Integer, server_default="0")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())

    # The guest's own RSVP; deleting the account deletes it (ON DELETE CASCADE).
    registration: Mapped[Optional[Registration]] = relationship(
        back_populates="user", passive_deletes=True
    )


class RevokedToken(Base):
    """Tokens ended by logout. Rows can be removed once `expires_at` has passed."""
    __tablename__ = "revoked_tokens"
    jti: Mapped[str] = mapped_column(String(36), primary_key=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime, index=True)
