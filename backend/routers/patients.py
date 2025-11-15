from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel.ext.asyncio.session import AsyncSession
from typing import List, Optional
from backend.db.main import get_db
from backend.services.patient_service import PatientService
from backend.services.appointment_service import AppointmentService
from backend.schemas.patient import (
    PatientCreate,
    PatientUpdate,
    PatientResponse,
    PatientWithAppointmentsResponse
)
from backend.schemas.appointment import AppointmentResponse

router = APIRouter(prefix="/patients", tags=["patients"])


@router.post("", response_model=PatientResponse, status_code=201)
async def create_patient(
    patient_data: PatientCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create a new patient"""
    try:
        patient = await PatientService.create_patient(db, patient_data)
        return patient
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error creating patient: {str(e)}"
        )


@router.get("", response_model=List[PatientResponse])
async def get_all_patients(
    name: Optional[str] = Query(None),
    email: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db)
):
    """Get all patients or search by name/email"""
    try:
        if name or email:
            patients = await PatientService.search_patients(db, name=name, email=email)
        else:
            patients = await PatientService.get_all_patients(db)
        return patients
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching patients: {str(e)}"
        )


@router.get("/{patient_id}", response_model=PatientWithAppointmentsResponse)
async def get_patient_profile(
    patient_id: int,
    db: AsyncSession = Depends(get_db)
):
    """Get patient profile with appointments"""
    try:
        patient = await PatientService.get_patient_by_id(db, patient_id)
        if not patient:
            raise HTTPException(status_code=404, detail="Patient not found")
        
        appointments = await AppointmentService.get_patient_appointments(db, patient_id)
        
        # Convert patient to dict to avoid greenlet issues
        patient_dict = {
            "id": patient.id,
            "name": patient.name,
            "email": patient.email,
            "phone": patient.phone,
            "date_of_birth": patient.date_of_birth,
            "address": patient.address,
            "city": patient.city,
            "created_at": patient.created_at
        }
        
        profile_data = PatientWithAppointmentsResponse.model_validate(patient_dict)
        profile_data.appointments = [AppointmentResponse.model_validate(a) for a in appointments]
        
        return profile_data
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching patient profile: {str(e)}"
        )


@router.put("/{patient_id}", response_model=PatientResponse)
async def update_patient(
    patient_id: int,
    patient_data: PatientUpdate,
    db: AsyncSession = Depends(get_db)
):
    """Update patient information"""
    try:
        patient = await PatientService.update_patient(db, patient_id, patient_data)
        if not patient:
            raise HTTPException(status_code=404, detail="Patient not found")
        return patient
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error updating patient: {str(e)}"
        )

