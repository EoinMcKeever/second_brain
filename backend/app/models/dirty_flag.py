"""DirtyFlag model - week change tracking."""

from datetime import datetime
from typing import Optional
import uuid

from sqlalchemy import Boolean, DateTime, String
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class DirtyFlag(Base):
    """Dirty flag model - tracks weeks that need re-solving."""

    __tablename__ = "dirty_flags"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    week_start: Mapped[datetime] = mapped_column(DateTime, nullable=False, unique=True)
    is_dirty: Mapped[bool] = mapped_column(Boolean, default=True)
    dirty_reason: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    last_solve_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
