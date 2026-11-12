from datetime import datetime
from typing import Optional

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from orm.database import Base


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

    table: Mapped[Optional[Table]] = relationship(back_populates="registrations")
