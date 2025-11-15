from sqlmodel import SQLModel, Field, Relationship
from typing import Optional, List
from datetime import datetime


class Patient(SQLModel, table=True):
    __tablename__ = "patients"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    email: str = Field(index=True, unique=True)
    phone: str = Field(default="")
    date_of_birth: Optional[datetime] = Field(default=None)
    address: str = Field(default="")
    city: str = Field(default="")
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
    # Relationships
    appointments: List["Appointment"] = Relationship(back_populates="patient")
    feedbacks: List["Feedback"] = Relationship(back_populates="patient")

