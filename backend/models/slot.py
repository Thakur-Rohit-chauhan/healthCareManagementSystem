from sqlmodel import SQLModel, Field, Relationship, Column, DateTime
from typing import Optional
from datetime import datetime
from enum import Enum


class SlotStatus(str, Enum):
    FREE = "free"
    BOOKED = "booked"
    EMERGENCY = "emergency"


class Slot(SQLModel, table=True):
    __tablename__ = "slots"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    doctor_id: int = Field(foreign_key="doctors.id", index=True)
    start_ts: datetime = Field(sa_column=Column(DateTime(timezone=True), index=True))
    end_ts: datetime = Field(sa_column=Column(DateTime(timezone=True)))
    status: str = Field(default="free", index=True)  # free, booked, emergency
    appointment_id: Optional[int] = Field(default=None, foreign_key="appointments.id", nullable=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    # Relationships
    doctor: Optional["Doctor"] = Relationship(back_populates="slots")
    # Note: appointment relationship is one-to-one via appointment_id

