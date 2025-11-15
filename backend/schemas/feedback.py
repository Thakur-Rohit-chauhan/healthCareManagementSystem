from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


class FeedbackCreate(BaseModel):
    appointment_id: int
    doctor_id: int
    patient_id: int
    rating: int = Field(ge=1, le=5)
    comment: str = ""


class FeedbackResponse(BaseModel):
    id: int
    appointment_id: int
    doctor_id: int
    patient_id: int
    rating: int
    comment: str
    created_at: datetime
    
    class Config:
        from_attributes = True

