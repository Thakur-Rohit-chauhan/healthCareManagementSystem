from sqlmodel import SQLModel, Field, Relationship, Column, DateTime
from typing import Optional
from datetime import datetime


class Feedback(SQLModel, table=True):
    __tablename__ = "feedbacks"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    appointment_id: int = Field(foreign_key="appointments.id", index=True)
    doctor_id: int = Field(foreign_key="doctors.id", index=True)
    patient_id: int = Field(foreign_key="patients.id", index=True)
    rating: int = Field(ge=1, le=5)  # 1-5 stars
    comment: str = Field(default="")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    # Relationships
    appointment: Optional["Appointment"] = Relationship(back_populates="feedback")
    doctor: Optional["Doctor"] = Relationship(back_populates="feedbacks")
    patient: Optional["Patient"] = Relationship(back_populates="feedbacks")

