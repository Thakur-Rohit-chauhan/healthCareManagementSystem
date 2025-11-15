"""
Background service for sending appointment reminders
"""
import asyncio
from datetime import datetime, timedelta, timezone
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select, and_
from backend.db.main import engine
from backend.models.appointment import Appointment
from backend.models.slot import Slot
from backend.models.patient import Patient
from backend.models.doctor import Doctor
from backend.services.email_service import EmailService
from sqlalchemy.orm import sessionmaker
from sqlalchemy.ext.asyncio import AsyncSession as SQLAlchemyAsyncSession


async def send_appointment_reminders():
    """Send reminders for appointments 24 hours before"""
    async_session = sessionmaker(
        engine, class_=SQLAlchemyAsyncSession, expire_on_commit=False
    )
    
    async with async_session() as session:
        try:
            # Get appointments scheduled for tomorrow (24 hours from now)
            now = datetime.now(timezone.utc)
            tomorrow_start = (now + timedelta(days=1)).replace(hour=0, minute=0, second=0, microsecond=0)
            tomorrow_end = tomorrow_start + timedelta(days=1)
            
            # Find appointments scheduled for tomorrow
            from sqlalchemy import select as sa_select
            statement = sa_select(Appointment, Slot, Patient, Doctor).join(
                Slot, Appointment.slot_id == Slot.id
            ).join(
                Patient, Appointment.patient_id == Patient.id
            ).join(
                Doctor, Appointment.doctor_id == Doctor.id
            ).where(
                and_(
                    Appointment.status == "scheduled",
                    Slot.start_ts >= tomorrow_start,
                    Slot.start_ts < tomorrow_end
                )
            )
            
            result = await session.execute(statement)
            appointments = result.all()
            
            sent_count = 0
            for appointment, slot, patient, doctor in appointments:
                try:
                    # Check if reminder was already sent (check Reminder table)
                    from backend.models.reminder import Reminder, ReminderType
                    reminder_check = sa_select(Reminder).where(
                        and_(
                            Reminder.appointment_id == appointment.id,
                            Reminder.reminder_type == ReminderType.APPOINTMENT_REMINDER.value,
                            Reminder.sent_at.isnot(None)
                        )
                    )
                    reminder_result = await session.execute(reminder_check)
                    existing_reminder = reminder_result.first()
                    
                    if existing_reminder:
                        continue  # Already sent
                    
                    # Send email reminder
                    EmailService.send_appointment_reminder(
                        patient_email=patient.email,
                        doctor_email=doctor.email,
                        patient_name=patient.name,
                        doctor_name=doctor.name,
                        appointment_time=slot.start_ts,
                        reason=appointment.reason or "General consultation"
                    )
                    
                    # Create reminder record
                    reminder = Reminder(
                        appointment_id=appointment.id,
                        reminder_type=ReminderType.APPOINTMENT_REMINDER.value,
                        sent_at=datetime.now(timezone.utc)
                    )
                    session.add(reminder)
                    await session.commit()
                    
                    sent_count += 1
                except Exception as e:
                    print(f"⚠️ Error sending reminder for appointment {appointment.id}: {e}")
                    await session.rollback()
            
            if sent_count > 0:
                print(f"✅ Sent {sent_count} appointment reminder(s)")
            
        except Exception as e:
            print(f"❌ Error in reminder service: {e}")
            await session.rollback()


async def reminder_worker():
    """Background worker that runs reminder checks periodically"""
    while True:
        try:
            await send_appointment_reminders()
        except Exception as e:
            print(f"❌ Reminder worker error: {e}")
        
        # Run every hour
        await asyncio.sleep(3600)


def start_reminder_service():
    """Start the reminder service in background"""
    import threading
    def run_worker():
        asyncio.run(reminder_worker())
    
    thread = threading.Thread(target=run_worker, daemon=True)
    thread.start()
    print("✅ Reminder service started")

