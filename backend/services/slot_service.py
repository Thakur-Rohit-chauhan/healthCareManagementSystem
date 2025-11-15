from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select, and_
from typing import List, Optional
from datetime import datetime, timedelta
from backend.models.slot import Slot
from backend.schemas.slot import SlotCreate


class SlotService:
    @staticmethod
    async def create_slot(db: AsyncSession, slot_data: SlotCreate) -> Slot:
        from datetime import timezone
        
        # Check for duplicate slot (same doctor, same start time)
        slot_start = slot_data.start_ts
        if slot_start.tzinfo is None:
            slot_start = slot_start.replace(tzinfo=timezone.utc)
        else:
            slot_start = slot_start.astimezone(timezone.utc)
        
        # Check if a slot with the same start time already exists for this doctor
        # Use a range check to account for timezone differences (within 1 minute)
        from datetime import timedelta
        slot_start_min = slot_start - timedelta(minutes=1)
        slot_start_max = slot_start + timedelta(minutes=1)
        
        existing_query = select(Slot).where(
            and_(
                Slot.doctor_id == slot_data.doctor_id,
                Slot.start_ts >= slot_start_min,
                Slot.start_ts <= slot_start_max
            )
        )
        result = await db.exec(existing_query)
        existing_slot = result.first()
        
        if existing_slot:
            raise ValueError(f"A slot already exists at {slot_start.strftime('%Y-%m-%d %H:%M:%S')} UTC")
        
        slot = Slot(**slot_data.model_dump())
        db.add(slot)
        await db.commit()
        await db.refresh(slot)
        return slot
    
    @staticmethod
    async def get_slots_by_doctor_and_date(
        db: AsyncSession,
        doctor_id: int,
        date: datetime
    ) -> List[Slot]:
        from datetime import timezone
        
        # Ensure date is timezone-aware (UTC)
        if date.tzinfo is None:
            date = date.replace(tzinfo=timezone.utc)
        else:
            date = date.astimezone(timezone.utc)
        
        start_of_day = date.replace(hour=0, minute=0, second=0, microsecond=0)
        end_of_day = start_of_day + timedelta(days=1)
        
        query = select(Slot).where(
            and_(
                Slot.doctor_id == doctor_id,
                Slot.start_ts >= start_of_day,
                Slot.start_ts < end_of_day
            )
        ).order_by(Slot.start_ts.asc())
        
        result = await db.exec(query)
        return list(result.all())
    
    @staticmethod
    async def get_slot_by_id(
        db: AsyncSession, 
        slot_id: int, 
        for_update: bool = False
    ) -> Optional[Slot]:
        """
        Get a slot by ID.
        
        Args:
            db: Database session
            slot_id: ID of the slot to retrieve
            for_update: If True, locks the row with SELECT FOR UPDATE to prevent concurrent modifications
        
        Returns:
            Slot object or None if not found
        """
        query = select(Slot).where(Slot.id == slot_id)
        
        if for_update:
            # Lock the row to prevent concurrent modifications
            # Other transactions will wait until this transaction commits/rolls back
            query = query.with_for_update()
        
        result = await db.exec(query)
        return result.first()
    
    @staticmethod
    async def find_earliest_free_slot(
        db: AsyncSession,
        doctor_id: int,
        days_ahead: int = 3
    ) -> Optional[Slot]:
        from datetime import timezone
        now = datetime.now(timezone.utc)
        end_date = now + timedelta(days=days_ahead)
        
        query = select(Slot).where(
            and_(
                Slot.doctor_id == doctor_id,
                Slot.status == "free",
                Slot.start_ts > now,
                Slot.start_ts <= end_date
            )
        ).order_by(Slot.start_ts.asc()).limit(1)
        
        result = await db.exec(query)
        return result.first()
    
    @staticmethod
    async def update_slot_status(
        db: AsyncSession,
        slot_id: int,
        status: str,
        appointment_id: Optional[int] = None
    ) -> Optional[Slot]:
        slot = await SlotService.get_slot_by_id(db, slot_id)
        if slot:
            slot.status = status
            slot.appointment_id = appointment_id
            await db.commit()
            await db.refresh(slot)
        return slot
    
    @staticmethod
    async def delete_slot(db: AsyncSession, slot_id: int) -> bool:
        """Delete a slot (only if it's free)"""
        slot = await SlotService.get_slot_by_id(db, slot_id)
        if not slot:
            return False
        
        if slot.status != "free":
            raise ValueError("Cannot delete a slot that is booked or has an emergency")
        
        await db.delete(slot)
        await db.commit()
        return True
    
    @staticmethod
    async def get_doctor_slots_in_range(
        db: AsyncSession,
        doctor_id: int,
        start_date: datetime,
        end_date: datetime
    ) -> List[Slot]:
        """Get all slots for a doctor within a date range"""
        query = select(Slot).where(
            and_(
                Slot.doctor_id == doctor_id,
                Slot.start_ts >= start_date,
                Slot.start_ts < end_date
            )
        ).order_by(Slot.start_ts.asc())
        
        result = await db.exec(query)
        return list(result.all())

