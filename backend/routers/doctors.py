from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel.ext.asyncio.session import AsyncSession
from typing import List, Optional
from backend.db.main import get_db
from backend.services.doctor_service import DoctorService
from backend.services.feedback_service import FeedbackService
from backend.schemas.doctor import (
    DoctorCreate,
    DoctorUpdate,
    DoctorResponse,
    DoctorSearchParams,
    DoctorProfileResponse
)
from backend.schemas.feedback import FeedbackResponse
from backend.schemas.slot import SlotResponse

router = APIRouter(prefix="/doctors", tags=["doctors"])


@router.post("", response_model=DoctorResponse, status_code=201)
async def register_doctor(
    doctor_data: DoctorCreate,
    db: AsyncSession = Depends(get_db)
):
    """Register a new doctor (requires admin approval)"""
    try:
        doctor = await DoctorService.create_doctor(db, doctor_data)
        # Convert to dict to avoid greenlet issues
        doctor_dict = {
            "id": doctor.id,
            "name": doctor.name,
            "email": doctor.email,
            "specialty": doctor.specialty,
            "disease_keywords": doctor.disease_keywords,
            "city": doctor.city,
            "clinic_address": doctor.clinic_address,
            "avg_consult_minutes": doctor.avg_consult_minutes,
            "bio": doctor.bio,
            "experience_years": doctor.experience_years,
            "rating_average": doctor.rating_average,
            "rating_count": doctor.rating_count,
            "approval_status": doctor.approval_status,
            "rejection_reason": doctor.rejection_reason,
            "created_at": doctor.created_at,
            "approved_at": doctor.approved_at
        }
        return DoctorResponse.model_validate(doctor_dict)
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error registering doctor: {str(e)}"
        )


@router.get("", response_model=List[DoctorResponse])
async def search_doctors(
    specialty: Optional[str] = Query(None),
    keyword: Optional[str] = Query(None),
    city: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db)
):
    """Search doctors by specialty, keyword, or city (only approved doctors)"""
    try:
        params = DoctorSearchParams(
            specialty=specialty,
            keyword=keyword,
            city=city
        )
        doctors = await DoctorService.search_doctors(db, params, include_pending=False)
        # Convert to response format with email
        doctors_response = []
        for doctor in doctors:
            doctor_dict = {
                "id": doctor.id,
                "name": doctor.name,
                "email": doctor.email,
                "specialty": doctor.specialty,
                "disease_keywords": doctor.disease_keywords,
                "city": doctor.city,
                "clinic_address": doctor.clinic_address,
                "avg_consult_minutes": doctor.avg_consult_minutes,
                "bio": doctor.bio,
                "experience_years": doctor.experience_years,
                "rating_average": doctor.rating_average,
                "rating_count": doctor.rating_count,
                "approval_status": doctor.approval_status,
                "rejection_reason": doctor.rejection_reason,
                "created_at": doctor.created_at,
                "approved_at": doctor.approved_at
            }
            doctors_response.append(DoctorResponse.model_validate(doctor_dict))
        return doctors_response
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching doctors: {str(e)}"
        )


@router.get("/{doctor_id}", response_model=DoctorProfileResponse)
async def get_doctor_profile(
    doctor_id: int,
    db: AsyncSession = Depends(get_db)
):
    """Get doctor profile with next available slot and feedbacks (for dashboard, no approval check)"""
    try:
        doctor = await DoctorService.get_doctor_by_id(db, doctor_id)
        if not doctor:
            raise HTTPException(status_code=404, detail="Doctor not found")
        
        # Note: Dashboard access doesn't require approval - doctors can view their own profile
        # Only public listings require approval
        
        next_slot = await DoctorService.get_next_available_slot(db, doctor_id)
        feedbacks = await FeedbackService.get_feedback_for_doctor(db, doctor_id)
        
        # Convert doctor to dict to avoid greenlet issues with relationships
        doctor_dict = {
            "id": doctor.id,
            "name": doctor.name,
            "email": doctor.email,
            "specialty": doctor.specialty,
            "disease_keywords": doctor.disease_keywords,
            "city": doctor.city,
            "clinic_address": doctor.clinic_address,
            "avg_consult_minutes": doctor.avg_consult_minutes,
            "bio": doctor.bio,
            "experience_years": doctor.experience_years,
            "rating_average": doctor.rating_average,
            "rating_count": doctor.rating_count,
            "approval_status": doctor.approval_status,
            "rejection_reason": doctor.rejection_reason,
            "created_at": doctor.created_at,
            "approved_at": doctor.approved_at
        }
        
        profile_data = DoctorProfileResponse.model_validate(doctor_dict)
        profile_data.next_available_slot = next_slot
        # Convert enriched feedbacks (which include patient_name) to response format
        # Note: FeedbackResponse doesn't include patient_name, so we'll use dict
        profile_data.feedbacks = feedbacks  # Already enriched with patient info
        
        return profile_data
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching doctor profile: {str(e)}"
        )


@router.get("/{doctor_id}/slots", response_model=List[SlotResponse])
async def get_doctor_slots_by_date(
    doctor_id: int,
    date: str = Query(..., description="Date in YYYY-MM-DD format"),
    db: AsyncSession = Depends(get_db)
):
    """Get slots for a doctor on a specific date"""
    try:
        from datetime import datetime, timezone
        from backend.services.slot_service import SlotService
        
        # Parse date string
        try:
            date_obj = datetime.strptime(date, "%Y-%m-%d")
            # Make it timezone-aware (UTC)
            date_obj = date_obj.replace(tzinfo=timezone.utc)
        except ValueError:
            raise HTTPException(
                status_code=400,
                detail="Invalid date format. Use YYYY-MM-DD"
            )
        
        # Get slots for the date
        slots = await SlotService.get_slots_by_doctor_and_date(db, doctor_id, date_obj)
        
        # Convert to response format
        slots_response = []
        for slot in slots:
            slot_dict = {
                "id": slot.id,
                "doctor_id": slot.doctor_id,
                "start_ts": slot.start_ts,
                "end_ts": slot.end_ts,
                "status": slot.status,
                "appointment_id": slot.appointment_id
            }
            slots_response.append(SlotResponse.model_validate(slot_dict))
        
        return slots_response
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching slots: {str(e)}"
        )


@router.get("/{doctor_id}/appointments", response_model=List[dict])
async def get_doctor_appointments(
    doctor_id: int,
    db: AsyncSession = Depends(get_db)
):
    """Get all appointments for a doctor with patient information"""
    try:
        from backend.services.appointment_service import AppointmentService
        appointments = await AppointmentService.get_doctor_appointments(db, doctor_id)
        return appointments
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching doctor appointments: {str(e)}"
        )


@router.put("/{doctor_id}", response_model=DoctorResponse)
async def update_doctor(
    doctor_id: int,
    doctor_update: DoctorUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Update doctor profile"""
    try:
        update_data = doctor_update.model_dump(exclude_unset=True)
        doctor = await DoctorService.update_doctor(db, doctor_id, update_data)
        if not doctor:
            raise HTTPException(status_code=404, detail="Doctor not found")
        
        # Convert to dict to avoid greenlet issues
        doctor_dict = {
            "id": doctor.id,
            "name": doctor.name,
            "email": doctor.email,
            "specialty": doctor.specialty,
            "disease_keywords": doctor.disease_keywords,
            "city": doctor.city,
            "clinic_address": doctor.clinic_address,
            "avg_consult_minutes": doctor.avg_consult_minutes,
            "bio": doctor.bio,
            "experience_years": doctor.experience_years,
            "rating_average": doctor.rating_average,
            "rating_count": doctor.rating_count,
            "approval_status": doctor.approval_status,
            "rejection_reason": doctor.rejection_reason,
            "created_at": doctor.created_at,
            "approved_at": doctor.approved_at
        }
        return DoctorResponse.model_validate(doctor_dict)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error updating doctor: {str(e)}"
        )

