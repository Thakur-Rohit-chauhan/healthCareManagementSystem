from sqlmodel import SQLModel, Field, Relationship
from typing import Optional, List
from datetime import datetime
from enum import Enum


class DoctorApprovalStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class Doctor(SQLModel, table=True):
    __tablename__ = "doctors"
    
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(index=True)
    email: str = Field(index=True, unique=True)
    specialty: str = Field(index=True)
    disease_keywords: str = Field(default="")  # Comma-separated keywords
    city: str = Field(index=True)
    clinic_address: str
    avg_consult_minutes: int = Field(default=30)
    bio: str = Field(default="")
    experience_years: int = Field(default=0)
    rating_average: float = Field(default=0.0)
    rating_count: int = Field(default=0)
    approval_status: str = Field(default="pending", index=True)  # pending, approved, rejected
    rejection_reason: Optional[str] = Field(default=None)  # Reason if rejected
    created_at: datetime = Field(default_factory=datetime.utcnow)
    approved_at: Optional[datetime] = Field(default=None)
    
    # Relationships
    slots: List["Slot"] = Relationship(back_populates="doctor")
    appointments: List["Appointment"] = Relationship(back_populates="doctor")
    feedbacks: List["Feedback"] = Relationship(back_populates="doctor")

