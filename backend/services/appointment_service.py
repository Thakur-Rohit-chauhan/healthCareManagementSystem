from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select, and_
from typing import List, Optional
from datetime import datetime, timezone
from backend.models.appointment import Appointment
from backend.models.slot import Slot
from backend.schemas.appointment import AppointmentCreate
from backend.services.slot_service import SlotService
from backend.services.feedback_service import FeedbackService


class AppointmentService:
    @staticmethod
    def _classify_appointment(appointment: Appointment, slot: Optional[Slot]) -> str:
        """
        Classify appointment as 'upcoming' or 'expired' based on slot time and status.
        - Cancelled appointments are always classified as 'expired' (past)
        - Completed appointments are always classified as 'expired' (past)
        - Returns 'upcoming' if slot is in the future and status is scheduled/rescheduled
        - Returns 'expired' if slot is in the past or appointment is cancelled/completed
        """
        # Cancelled and completed appointments should always be in expired/past section
        if appointment.status in ["cancelled", "completed"]:
            return "expired"
        
        if not slot or not slot.start_ts:
            return "unknown"
        
        now = datetime.now(timezone.utc)
        slot_start = slot.start_ts
        
        # Ensure timezone-aware comparison
        if slot_start.tzinfo is None:
            slot_start = slot_start.replace(tzinfo=timezone.utc)
        else:
            slot_start = slot_start.astimezone(timezone.utc)
        
        return "expired" if slot_start < now else "upcoming"
    
    @staticmethod
    async def _enrich_appointment_dict(
        db: AsyncSession,
        appointment: Appointment,
        slot: Optional[Slot]
    ) -> dict:
        """Enrich appointment dict with classification and feedback status"""
        from datetime import timezone
        
        apt_dict = {
            "id": appointment.id,
            "slot_id": appointment.slot_id,
            "doctor_id": appointment.doctor_id,
            "patient_id": appointment.patient_id,
            "is_emergency": appointment.is_emergency,
            "reason": appointment.reason,
            "status": appointment.status,
            "created_at": appointment.created_at,
            "completed_at": appointment.completed_at,
            "slot": {
                "id": slot.id,
                "doctor_id": slot.doctor_id,
                "start_ts": slot.start_ts,
                "end_ts": slot.end_ts,
                "status": slot.status,
                "appointment_id": slot.appointment_id
            } if slot else None
        }
        
        # Add classification (expired/upcoming)
        apt_dict["classification"] = AppointmentService._classify_appointment(appointment, slot)
        
        # Check if feedback exists
        has_feedback = await FeedbackService.check_feedback_exists(db, appointment.id)
        apt_dict["has_feedback"] = has_feedback
        
        # Get feedback if it exists
        if has_feedback:
            feedback = await FeedbackService.get_feedback_by_appointment(db, appointment.id)
            apt_dict["feedback"] = {
                "id": feedback.id,
                "rating": feedback.rating,
                "comment": feedback.comment,
                "created_at": feedback.created_at
            } if feedback else None
        else:
            apt_dict["feedback"] = None
        
        return apt_dict
    
    @staticmethod
    async def book_appointment(
        db: AsyncSession,
        appointment_data: AppointmentCreate
    ) -> Optional[Appointment]:
        """
        Atomic booking: update slot status and create appointment in transaction.
        Enforces 1-week constraint and prevents race conditions with row-level locking.
        
        Uses SELECT FOR UPDATE to lock the slot row, ensuring only one user can book
        a slot at a time. If two users try to book simultaneously:
        - First user acquires lock and books successfully
        - Second user waits for lock, then sees slot is already booked
        """
        from datetime import timedelta
        
        try:
            # Lock the slot row to prevent concurrent bookings (SELECT FOR UPDATE)
            # This ensures only one transaction can book this slot at a time
            slot = await SlotService.get_slot_by_id(db, appointment_data.slot_id, for_update=True)
            if not slot or slot.status != "free":
                return None  # Slot not available
            
            # Enforce 1-week constraint
            from datetime import timezone
            now = datetime.now(timezone.utc)
            max_date = now + timedelta(days=7)
            
            # Ensure slot.start_ts is timezone-aware for comparison
            slot_start = slot.start_ts
            if slot_start.tzinfo is None:
                slot_start = slot_start.replace(tzinfo=timezone.utc)
            else:
                slot_start = slot_start.astimezone(timezone.utc)
            
            if slot_start > max_date:
                raise ValueError("Appointments can only be booked for the next 7 days")
            
            if slot_start < now:
                raise ValueError("Cannot book appointments in the past")
            
            # Create appointment first
            appointment = Appointment(**appointment_data.model_dump())
            db.add(appointment)
            await db.flush()  # Get appointment.id
            
            # Update slot atomically
            slot.status = "booked"
            slot.appointment_id = appointment.id
            
            await db.commit()
            await db.refresh(appointment)
            return appointment
        except Exception:
            await db.rollback()
            raise
    
    @staticmethod
    async def book_emergency_appointment(
        db: AsyncSession,
        doctor_id: int,
        patient_id: int,
        reason: str
    ) -> Optional[Appointment]:
        """Find earliest free slot and book it as emergency"""
        slot = await SlotService.find_earliest_free_slot(db, doctor_id, days_ahead=3)
        
        if not slot:
            return None
        
        appointment_data = AppointmentCreate(
            slot_id=slot.id,
            doctor_id=doctor_id,
            patient_id=patient_id,
            is_emergency=True,
            reason=reason
        )
        
        return await AppointmentService.book_appointment(db, appointment_data)
    
    @staticmethod
    async def reschedule_appointment(
        db: AsyncSession,
        appointment_id: int,
        new_slot_id: int
    ) -> Optional[Appointment]:
        """Reschedule: free old slot, book new slot, update appointment"""
        try:
            appointment = await AppointmentService.get_appointment_by_id(db, appointment_id)
            if not appointment or appointment.status != "scheduled":
                return None
            
            old_slot = await SlotService.get_slot_by_id(db, appointment.slot_id)
            # Lock the new slot to prevent concurrent bookings during reschedule
            new_slot = await SlotService.get_slot_by_id(db, new_slot_id, for_update=True)
            
            if not new_slot or new_slot.status != "free":
                return None
            
            # Free old slot
            if old_slot:
                old_slot.status = "free"
                old_slot.appointment_id = None
            
            # Book new slot
            new_slot.status = "booked"
            new_slot.appointment_id = appointment_id
            
            # Update appointment
            appointment.slot_id = new_slot_id
            appointment.status = "rescheduled"
            
            await db.commit()
            await db.refresh(appointment)
            return appointment
        except Exception:
            await db.rollback()
            raise
    
    @staticmethod
    async def cancel_appointment(
        db: AsyncSession,
        appointment_id: int
    ) -> Optional[Appointment]:
        """Cancel appointment and free the slot"""
        try:
            appointment = await AppointmentService.get_appointment_by_id(db, appointment_id)
            
            if not appointment or appointment.status in ["cancelled", "completed"]:
                return None
            
            slot = await SlotService.get_slot_by_id(db, appointment.slot_id)
            if slot:
                slot.status = "free"
                slot.appointment_id = None
            
            appointment.status = "cancelled"
            await db.commit()
            await db.refresh(appointment)
            return appointment
        except Exception:
            await db.rollback()
            raise
    
    @staticmethod
    async def get_appointment_by_id(
        db: AsyncSession,
        appointment_id: int
    ) -> Optional[Appointment]:
        result = await db.exec(select(Appointment).where(Appointment.id == appointment_id))
        return result.first()
    
    @staticmethod
    async def get_patient_appointments(
        db: AsyncSession,
        patient_id: int
    ) -> List[dict]:
        from sqlmodel import select
        from backend.models.slot import Slot
        
        # Get appointments
        query = select(Appointment).where(
            Appointment.patient_id == patient_id
        ).order_by(Appointment.created_at.desc())
        
        result = await db.exec(query)
        appointments = list(result.all())
        
        # Fetch slots for each appointment and enrich with classification
        appointments_with_slots = []
        for appointment in appointments:
            slot = await SlotService.get_slot_by_id(db, appointment.slot_id)
            apt_dict = await AppointmentService._enrich_appointment_dict(db, appointment, slot)
            appointments_with_slots.append(apt_dict)
        
        return appointments_with_slots
    
    @staticmethod
    async def get_doctor_appointments(
        db: AsyncSession,
        doctor_id: int
    ) -> List[dict]:
        """Get all appointments for a doctor with patient information"""
        from sqlmodel import select
        from backend.models.patient import Patient
        from backend.models.slot import Slot
        
        # Get appointments for this doctor (include all statuses except cancelled)
        query = select(Appointment).where(
            Appointment.doctor_id == doctor_id
        ).where(
            Appointment.status != "cancelled"  # Show all except cancelled
        ).order_by(Appointment.created_at.desc())
        
        result = await db.exec(query)
        appointments = list(result.all())
        
        # Fetch patient and slot info for each appointment
        appointments_with_details = []
        for appointment in appointments:
            # Get patient
            patient_query = select(Patient).where(Patient.id == appointment.patient_id)
            patient_result = await db.exec(patient_query)
            patient = patient_result.first()
            
            # Get slot
            slot = await SlotService.get_slot_by_id(db, appointment.slot_id)
            
            # Convert to dict with all details
            apt_dict = await AppointmentService._enrich_appointment_dict(db, appointment, slot)
            
            # Add patient information
            apt_dict["patient"] = {
                "id": patient.id,
                "name": patient.name,
                "email": patient.email,
                "phone": patient.phone or "",
                "address": patient.address or ""
            } if patient else None
            
            appointments_with_details.append(apt_dict)
        
        return appointments_with_details

