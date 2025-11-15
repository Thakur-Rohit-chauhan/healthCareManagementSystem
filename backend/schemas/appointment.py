from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class AppointmentCreate(BaseModel):
    slot_id: int
    doctor_id: int
    patient_id: int
    is_emergency: bool = False
    reason: str = ""


class AppointmentResponse(BaseModel):
    id: int
    slot_id: int
    doctor_id: int
    patient_id: int
    is_emergency: bool
    reason: str
    status: str
    created_at: datetime
    completed_at: Optional[datetime] = None
    slot: Optional[dict] = None  # Changed from SlotResponse to avoid circular dependency
    classification: Optional[str] = None  # "upcoming" or "expired"
    has_feedback: Optional[bool] = False
    feedback: Optional[dict] = None  # Contains rating, comment, created_at if feedback exists
    
    class Config:
        from_attributes = True
        extra = "allow"  # Allow extra fields for backward compatibility


class AppointmentBookRequest(BaseModel):
    slot_id: int
    doctor_id: int
    patient_id: int
    reason: str = ""


class AppointmentEmergencyRequest(BaseModel):
    doctor_id: int
    patient_id: int
    reason: str = ""


class AppointmentRescheduleRequest(BaseModel):
    appointment_id: int
    new_slot_id: int


class AppointmentCancelRequest(BaseModel):
    appointment_id: int

