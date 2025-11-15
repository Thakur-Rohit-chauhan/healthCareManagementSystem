from pydantic import BaseModel
from typing import Optional
from datetime import datetime


class SlotResponse(BaseModel):
    id: int
    doctor_id: int
    start_ts: datetime
    end_ts: datetime
    status: str
    appointment_id: Optional[int] = None
    
    class Config:
        from_attributes = True


class SlotCreate(BaseModel):
    doctor_id: int
    start_ts: datetime
    end_ts: datetime
    status: str = "free"


class SlotUpdate(BaseModel):
    status: Optional[str] = None
    appointment_id: Optional[int] = None


class SlotByDateParams(BaseModel):
    date: str  # YYYY-MM-DD format

