from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime


class DoctorCreate(BaseModel):
    name: str
    email: str
    specialty: str
    disease_keywords: str = ""
    city: str
    clinic_address: str
    avg_consult_minutes: int = 30
    bio: str = ""
    experience_years: int = 0


class DoctorUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    specialty: Optional[str] = None
    disease_keywords: Optional[str] = None
    city: Optional[str] = None
    clinic_address: Optional[str] = None
    avg_consult_minutes: Optional[int] = None
    bio: Optional[str] = None
    experience_years: Optional[int] = None


class DoctorResponse(BaseModel):
    id: int
    name: str
    email: str
    specialty: str
    disease_keywords: str
    city: str
    clinic_address: str
    avg_consult_minutes: int
    bio: str
    experience_years: int
    rating_average: float
    rating_count: int
    approval_status: str
    rejection_reason: Optional[str] = None
    created_at: datetime
    approved_at: Optional[datetime] = None
    
    class Config:
        from_attributes = True


class DoctorSearchParams(BaseModel):
    specialty: Optional[str] = None
    keyword: Optional[str] = None
    city: Optional[str] = None


class DoctorProfileResponse(DoctorResponse):
    next_available_slot: Optional[datetime] = None
    feedbacks: List = []  # Will be populated with FeedbackResponse
