from sqlmodel import SQLModel, Field, Relationship, Column, DateTime
from typing import Optional
from datetime import datetime
from enum import Enum


class ReminderType(str, Enum):
    APPOINTMENT_REMINDER = "appointment_reminder"
    RESCHEDULE_REMINDER = "reschedule_reminder"


class Reminder(SQLModel, table=True):
    __tablename__ = "reminders"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    appointment_id: int = Field(foreign_key="appointments.id", index=True)
    sent_at: Optional[datetime] = Field(default=None, sa_column=Column(DateTime(timezone=True), nullable=True))
    reminder_type: str = Field(default="appointment_reminder")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    # Relationships
    appointment: Optional["Appointment"] = Relationship(back_populates="reminders")

