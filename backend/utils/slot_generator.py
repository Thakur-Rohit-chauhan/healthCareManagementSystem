from sqlmodel.ext.asyncio.session import AsyncSession
from datetime import datetime, timedelta
from typing import Optional, List
from backend.models.slot import Slot
from backend.models.doctor import Doctor


class SlotGenerator:
    @staticmethod
    async def generate_weekly_slots(
        db: AsyncSession,
        doctor_id: int,
        working_hours_start: int = 9,  # 9 AM
        working_hours_end: int = 17,  # 5 PM
        slot_duration_minutes: int = 30,
        skip_holidays: bool = True,
        start_date: Optional[datetime] = None
    ) -> List[Slot]:
        """Generate weekly slots for a doctor"""
        if start_date is None:
            start_date = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
        
        slots = []
        current_date = start_date
        
        # Generate slots for next 7 days
        for day in range(7):
            # Skip weekends if skip_holidays is True
            if skip_holidays and current_date.weekday() >= 5:  # Saturday = 5, Sunday = 6
                current_date += timedelta(days=1)
                continue
            
            # Generate slots for the day
            current_time = current_date.replace(hour=working_hours_start, minute=0)
            end_of_day = current_date.replace(hour=working_hours_end, minute=0)
            
            while current_time < end_of_day:
                slot_end = current_time + timedelta(minutes=slot_duration_minutes)
                
                # Check if slot already exists
                from backend.services.slot_service import SlotService
                existing_slots = await SlotService.get_slots_by_doctor_and_date(
                    db, doctor_id, current_time
                )
                
                slot_exists = any(
                    s.start_ts == current_time for s in existing_slots
                )
                
                if not slot_exists:
                    slot = Slot(
                        doctor_id=doctor_id,
                        start_ts=current_time,
                        end_ts=slot_end,
                        status="free"
                    )
                    slots.append(slot)
                
                current_time += timedelta(minutes=slot_duration_minutes)
            
            current_date += timedelta(days=1)
        
        # Bulk insert slots
        if slots:
            try:
                for slot in slots:
                    db.add(slot)
                await db.commit()
                for slot in slots:
                    await db.refresh(slot)
            except Exception:
                await db.rollback()
                raise
        
        return slots

