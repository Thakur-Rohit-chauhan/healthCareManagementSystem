from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel.ext.asyncio.session import AsyncSession
from typing import List
from backend.db.main import get_db
from backend.services.appointment_service import AppointmentService
from backend.services.slot_service import SlotService
from backend.schemas.appointment import (
    AppointmentResponse,
    AppointmentBookRequest,
    AppointmentEmergencyRequest,
    AppointmentRescheduleRequest,
    AppointmentCancelRequest
)
from backend.websocket_manager import websocket_manager

router = APIRouter(prefix="", tags=["appointments"])


@router.post("/book", response_model=AppointmentResponse)
async def book_appointment(
    request: AppointmentBookRequest,
    db: AsyncSession = Depends(get_db)
):
    """Book a normal appointment"""
    from backend.schemas.appointment import AppointmentCreate
    
    appointment_data = AppointmentCreate(
        slot_id=request.slot_id,
        doctor_id=request.doctor_id,
        patient_id=request.patient_id,
        is_emergency=False,
        reason=request.reason
    )
    
    try:
        appointment = await AppointmentService.book_appointment(db, appointment_data)
        if not appointment:
            raise HTTPException(status_code=400, detail="Slot not available")
        
        # Send email notification
        try:
            from backend.services.email_service import EmailService
            from backend.services.patient_service import PatientService
            from backend.services.doctor_service import DoctorService
            
            # Get patient and doctor details
            patient = await PatientService.get_patient_by_id(db, request.patient_id)
            doctor = await DoctorService.get_doctor_by_id(db, request.doctor_id)
            slot = await SlotService.get_slot_by_id(db, request.slot_id)
            
            if patient and doctor and slot:
                EmailService.send_appointment_confirmation(
                    patient_email=patient.email,
                    doctor_email=doctor.email,
                    patient_name=patient.name,
                    doctor_name=doctor.name,
                    appointment_time=slot.start_ts,
                    reason=request.reason
                )
        except Exception as email_error:
            print(f"⚠️ Failed to send email notification: {email_error}")
            # Don't fail the booking if email fails
        
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    
    # Broadcast slot update via WebSocket
    slot = await SlotService.get_slot_by_id(db, request.slot_id)
    if slot:
        await websocket_manager.broadcast_slot_update(
            slot_id=slot.id,
            doctor_id=slot.doctor_id,
            status=slot.status,
            start_ts=slot.start_ts
        )
    
    return appointment


@router.post("/book/emergency", response_model=AppointmentResponse)
async def book_emergency_appointment(
    request: AppointmentEmergencyRequest,
    db: AsyncSession = Depends(get_db)
):
    """Book an emergency appointment (finds earliest available slot)"""
    appointment = await AppointmentService.book_emergency_appointment(
        db,
        request.doctor_id,
        request.patient_id,
        request.reason
    )
    
    if not appointment:
        raise HTTPException(
            status_code=404,
            detail="No available slots for emergency booking in next 3 days"
        )
    
    # Send emergency email notification
    try:
        from backend.services.email_service import EmailService
        from backend.services.patient_service import PatientService
        from backend.services.doctor_service import DoctorService
        
        # Get patient and doctor details
        patient = await PatientService.get_patient_by_id(db, request.patient_id)
        doctor = await DoctorService.get_doctor_by_id(db, request.doctor_id)
        slot = await SlotService.get_slot_by_id(db, appointment.slot_id)
        
        if patient and doctor and slot:
            EmailService.send_emergency_appointment_notification(
                patient_email=patient.email,
                doctor_email=doctor.email,
                patient_name=patient.name,
                doctor_name=doctor.name,
                appointment_time=slot.start_ts,
                reason=request.reason,
                patient_id=patient.id,
                patient_phone=patient.phone or "",
                patient_address=patient.address or ""
            )
    except Exception as email_error:
        print(f"⚠️ Failed to send emergency email notification: {email_error}")
        # Don't fail the booking if email fails
    
    # Broadcast slot update via WebSocket
    slot = await SlotService.get_slot_by_id(db, appointment.slot_id)
    if slot:
        await websocket_manager.broadcast_slot_update(
            slot_id=slot.id,
            doctor_id=slot.doctor_id,
            status=slot.status,
            start_ts=slot.start_ts
        )
    
    return appointment


@router.post("/reschedule", response_model=AppointmentResponse)
async def reschedule_appointment(
    request: AppointmentRescheduleRequest,
    db: AsyncSession = Depends(get_db)
):
    """Reschedule an existing appointment"""
    appointment = await AppointmentService.reschedule_appointment(
        db,
        request.appointment_id,
        request.new_slot_id
    )
    
    if not appointment:
        raise HTTPException(
            status_code=400,
            detail="Cannot reschedule. Appointment not found or new slot not available"
        )
    
    # Broadcast updates for both old and new slots
    old_slot = await SlotService.get_slot_by_id(db, appointment.slot_id)
    if old_slot:
        await websocket_manager.broadcast_slot_update(
            slot_id=old_slot.id,
            doctor_id=old_slot.doctor_id,
            status=old_slot.status,
            start_ts=old_slot.start_ts
        )
    
    return appointment


@router.post("/cancel", response_model=AppointmentResponse)
async def cancel_appointment(
    request: AppointmentCancelRequest,
    db: AsyncSession = Depends(get_db)
):
    """Cancel an appointment"""
    appointment = await AppointmentService.cancel_appointment(
        db,
        request.appointment_id
    )
    
    if not appointment:
        raise HTTPException(
            status_code=400,
            detail="Cannot cancel appointment. Not found or already cancelled/completed"
        )
    
    # Broadcast slot update via WebSocket
    slot = await SlotService.get_slot_by_id(db, appointment.slot_id)
    if slot:
        await websocket_manager.broadcast_slot_update(
            slot_id=slot.id,
            doctor_id=slot.doctor_id,
            status=slot.status,
            start_ts=slot.start_ts
        )
    
    return appointment


@router.get("/appointments", response_model=List[AppointmentResponse])
async def get_patient_appointments(
    patient_id: int = Query(...),
    db: AsyncSession = Depends(get_db)
):
    """Get all appointments for a patient"""
    try:
        appointments_data = await AppointmentService.get_patient_appointments(db, patient_id)
        # Convert to AppointmentResponse with slot info
        appointments = []
        for apt_data in appointments_data:
            appointment = AppointmentResponse.model_validate(apt_data)
            appointments.append(appointment)
        return appointments
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching patient appointments: {str(e)}"
        )


@router.get("/appointment/{appointment_id}", response_model=AppointmentResponse)
async def get_appointment_details(
    appointment_id: int,
    db: AsyncSession = Depends(get_db)
):
    """Get appointment details"""
    try:
        appointment = await AppointmentService.get_appointment_by_id(db, appointment_id)
        if not appointment:
            raise HTTPException(status_code=404, detail="Appointment not found")
        
        # Get slot information and enrich with classification
        slot = await SlotService.get_slot_by_id(db, appointment.slot_id)
        apt_dict = await AppointmentService._enrich_appointment_dict(db, appointment, slot)
        return AppointmentResponse.model_validate(apt_dict)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching appointment details: {str(e)}"
        )


@router.get("/video/{appointment_id}")
async def get_telemedicine_mock(appointment_id: int):
    """Mock telemedicine endpoint - returns placeholder meeting link"""
    return {
        "appointment_id": appointment_id,
        "meeting_link": f"https://meet.example.com/{appointment_id}",
        "status": "mock_telemedicine"
    }

