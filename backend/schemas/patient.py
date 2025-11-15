from pydantic import BaseModel, EmailStr
from typing import Optional, List
from datetime import datetime


class PatientCreate(BaseModel):
    name: str
    email: EmailStr
    phone: str = ""
    date_of_birth: Optional[datetime] = None
    address: str = ""
    city: str = ""


class PatientUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    date_of_birth: Optional[datetime] = None
    address: Optional[str] = None
    city: Optional[str] = None


class PatientResponse(BaseModel):
    id: int
    name: str
    email: str
    phone: str
    date_of_birth: Optional[datetime] = None
    address: str
    city: str
    created_at: datetime
    
    class Config:
        from_attributes = True


class PatientWithAppointmentsResponse(PatientResponse):
    appointments: List = []  # Will be populated with AppointmentResponse

