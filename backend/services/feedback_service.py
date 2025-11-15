from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select, func
from typing import List, Optional
from backend.models.feedback import Feedback
from backend.models.doctor import Doctor
from backend.schemas.feedback import FeedbackCreate


class FeedbackService:
    @staticmethod
    async def create_feedback(
        db: AsyncSession,
        feedback_data: FeedbackCreate
    ) -> Feedback:
        """Create feedback for an appointment. Prevents duplicate feedback."""
        try:
            # Check if feedback already exists for this appointment
            existing = await FeedbackService.get_feedback_by_appointment(
                db, feedback_data.appointment_id
            )
            if existing:
                raise ValueError("Feedback already exists for this appointment")
            
            feedback = Feedback(**feedback_data.model_dump())
            db.add(feedback)
            
            # Update doctor's rating
            doctor = await db.get(Doctor, feedback_data.doctor_id)
            if doctor:
                # Recalculate average rating
                result = await db.exec(
                    select(func.avg(Feedback.rating), func.count(Feedback.id))
                    .where(Feedback.doctor_id == feedback_data.doctor_id)
                )
                avg_rating, count = result.first()
                
                doctor.rating_average = float(avg_rating) if avg_rating else 0.0
                doctor.rating_count = count or 0
            
            await db.commit()
            await db.refresh(feedback)
            return feedback
        except Exception:
            await db.rollback()
            raise
    
    @staticmethod
    async def get_feedback_for_doctor(
        db: AsyncSession,
        doctor_id: int
    ) -> List[dict]:
        """Get all feedback for a doctor with patient information"""
        from backend.models.patient import Patient
        
        query = select(Feedback).where(
            Feedback.doctor_id == doctor_id
        ).order_by(Feedback.created_at.desc())
        
        result = await db.exec(query)
        feedbacks = list(result.all())
        
        # Enrich feedbacks with patient information
        enriched_feedbacks = []
        for feedback in feedbacks:
            # Get patient information
            patient = await db.get(Patient, feedback.patient_id)
            
            feedback_dict = {
                "id": feedback.id,
                "appointment_id": feedback.appointment_id,
                "doctor_id": feedback.doctor_id,
                "patient_id": feedback.patient_id,
                "rating": feedback.rating,
                "comment": feedback.comment,
                "created_at": feedback.created_at,
                "patient_name": patient.name if patient else "Anonymous"
            }
            enriched_feedbacks.append(feedback_dict)
        
        return enriched_feedbacks
    
    @staticmethod
    async def get_feedback_by_appointment(
        db: AsyncSession,
        appointment_id: int
    ) -> Optional[Feedback]:
        """Get feedback for a specific appointment"""
        query = select(Feedback).where(
            Feedback.appointment_id == appointment_id
        )
        result = await db.exec(query)
        return result.first()
    
    @staticmethod
    async def get_patient_feedback_history(
        db: AsyncSession,
        patient_id: int
    ) -> List[Feedback]:
        """Get all feedback submitted by a patient"""
        query = select(Feedback).where(
            Feedback.patient_id == patient_id
        ).order_by(Feedback.created_at.desc())
        
        result = await db.exec(query)
        return list(result.all())
    
    @staticmethod
    async def check_feedback_exists(
        db: AsyncSession,
        appointment_id: int
    ) -> bool:
        """Check if feedback already exists for an appointment"""
        feedback = await FeedbackService.get_feedback_by_appointment(db, appointment_id)
        return feedback is not None

