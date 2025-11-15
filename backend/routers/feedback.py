from fastapi import APIRouter, Depends, HTTPException
from sqlmodel.ext.asyncio.session import AsyncSession
from typing import List, Optional
from backend.db.main import get_db
from backend.services.feedback_service import FeedbackService
from backend.schemas.feedback import FeedbackCreate, FeedbackResponse

router = APIRouter(prefix="", tags=["feedback"])


@router.post("/feedback", response_model=FeedbackResponse)
async def submit_feedback(
    feedback_data: FeedbackCreate,
    db: AsyncSession = Depends(get_db)
):
    """Submit feedback for an appointment"""
    feedback = await FeedbackService.create_feedback(db, feedback_data)
    return feedback


@router.get("/doctor/{doctor_id}/feedback")
async def get_feedback_for_doctor(
    doctor_id: int,
    db: AsyncSession = Depends(get_db)
):
    """Get all feedback for a doctor with patient information"""
    feedbacks = await FeedbackService.get_feedback_for_doctor(db, doctor_id)
    return feedbacks  # Returns enriched feedbacks with patient_name


@router.get("/appointment/{appointment_id}/feedback", response_model=Optional[FeedbackResponse])
async def get_feedback_for_appointment(
    appointment_id: int,
    db: AsyncSession = Depends(get_db)
):
    """Get feedback for a specific appointment"""
    feedback = await FeedbackService.get_feedback_by_appointment(db, appointment_id)
    return feedback


@router.get("/patient/{patient_id}/feedback", response_model=List[FeedbackResponse])
async def get_patient_feedback_history(
    patient_id: int,
    db: AsyncSession = Depends(get_db)
):
    """Get all feedback submitted by a patient"""
    feedbacks = await FeedbackService.get_patient_feedback_history(db, patient_id)
    return feedbacks


@router.get("/appointment/{appointment_id}/feedback/exists")
async def check_feedback_exists(
    appointment_id: int,
    db: AsyncSession = Depends(get_db)
):
    """Check if feedback exists for an appointment"""
    exists = await FeedbackService.check_feedback_exists(db, appointment_id)
    return {"exists": exists}

