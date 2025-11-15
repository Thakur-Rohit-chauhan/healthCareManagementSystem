from sqlmodel import SQLModel, Field, Relationship, Column, DateTime
from typing import Optional, List
from datetime import datetime
from enum import Enum


class AppointmentStatus(str, Enum):
    SCHEDULED = "scheduled"
    CANCELLED = "cancelled"
    COMPLETED = "completed"
    RESCHEDULED = "rescheduled"


class Appointment(SQLModel, table=True):
    __tablename__ = "appointments"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    slot_id: int = Field(foreign_key="slots.id", index=True)
    doctor_id: int = Field(foreign_key="doctors.id", index=True)
    patient_id: int = Field(foreign_key="patients.id", index=True)
    is_emergency: bool = Field(default=False)
    reason: str = Field(default="")
    status: str = Field(default="scheduled", index=True)  # scheduled, cancelled, completed, rescheduled
    created_at: datetime = Field(default_factory=datetime.utcnow)
    completed_at: Optional[datetime] = Field(default=None, sa_column=Column(DateTime(timezone=True), nullable=True))
    
    # Relationships
    # Note: slot relationship is via slot_id foreign key
    doctor: Optional["Doctor"] = Relationship(back_populates="appointments")
    patient: Optional["Patient"] = Relationship(back_populates="appointments")
    feedback: Optional["Feedback"] = Relationship(back_populates="appointment")
    reminders: List["Reminder"] = Relationship(back_populates="appointment")

