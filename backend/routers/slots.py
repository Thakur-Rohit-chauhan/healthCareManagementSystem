from fastapi import APIRouter, Depends, HTTPException, Query
from sqlmodel.ext.asyncio.session import AsyncSession
from typing import List
from datetime import datetime, timedelta
from backend.db.main import get_db
from backend.services.slot_service import SlotService
from backend.schemas.slot import SlotResponse, SlotCreate

router = APIRouter(prefix="/slots", tags=["slots"])


@router.post("", response_model=SlotResponse, status_code=201)
async def create_slot(
    slot_data: SlotCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create a new slot - Enforces 1-week constraint"""
    try:
        # Enforce 1-week constraint
        from datetime import timezone
        now = datetime.now(timezone.utc)
        max_date = now + timedelta(days=7)
        
        slot_start = slot_data.start_ts
        # Ensure timezone-aware datetime
        if slot_start.tzinfo is None:
            # If naive, assume UTC
            slot_start = slot_start.replace(tzinfo=timezone.utc)
        else:
            # Convert to UTC for comparison
            slot_start = slot_start.astimezone(timezone.utc)
        
        # Make now and max_date timezone-aware for comparison
        if now.tzinfo is None:
            now = now.replace(tzinfo=timezone.utc)
        if max_date.tzinfo is None:
            max_date = max_date.replace(tzinfo=timezone.utc)
        
        # Compare in UTC (slot_start is already timezone-aware from above)
        if slot_start < now:
            raise HTTPException(
                status_code=400,
                detail="Cannot create slots in the past"
            )
        
        if slot_start > max_date:
            raise HTTPException(
                status_code=400,
                detail="Slots can only be created for the next 7 days"
            )
        
        # Ensure end_ts is also timezone-aware
        slot_end = slot_data.end_ts
        if slot_end.tzinfo is None:
            slot_end = slot_end.replace(tzinfo=timezone.utc)
        
        # Create slot with timezone-aware datetimes
        slot_data_dict = slot_data.model_dump()
        slot_data_dict['start_ts'] = slot_start
        slot_data_dict['end_ts'] = slot_end
        
        from backend.schemas.slot import SlotCreate
        slot_create = SlotCreate(**slot_data_dict)
        
        slot = await SlotService.create_slot(db, slot_create)
        return slot
    except ValueError as e:
        # Handle duplicate slot error
        raise HTTPException(
            status_code=400,
            detail=str(e)
        )
    except HTTPException:
        raise
    except Exception as e:
        import traceback
        print(f"Error creating slot: {e}")
        print(traceback.format_exc())
        raise HTTPException(
            status_code=500,
            detail=f"Error creating slot: {str(e)}"
        )


@router.delete("/{slot_id}")
async def delete_slot(
    slot_id: int,
    db: AsyncSession = Depends(get_db)
):
    """Delete a slot (only if it's free)"""
    try:
        success = await SlotService.delete_slot(db, slot_id)
        if not success:
            raise HTTPException(status_code=404, detail="Slot not found")
        return {"message": "Slot deleted successfully"}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error deleting slot: {str(e)}"
        )


# Note: This endpoint conflicts with /doctors/{doctor_id}/slots
# Keeping it for backward compatibility but the main endpoint is in doctors router
