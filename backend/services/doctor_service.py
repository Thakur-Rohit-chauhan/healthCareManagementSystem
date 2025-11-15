from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select, or_, func
from typing import List, Optional
from datetime import datetime
from backend.models.doctor import Doctor
from backend.schemas.doctor import DoctorCreate, DoctorSearchParams
from backend.models.slot import Slot


class DoctorService:
    @staticmethod
    async def create_doctor(db: AsyncSession, doctor_data: DoctorCreate) -> Doctor:
        """Create a new doctor with pending approval status"""
        doctor_dict = doctor_data.model_dump()
        doctor_dict["approval_status"] = "pending"  # New doctors need approval
        doctor = Doctor(**doctor_dict)
        db.add(doctor)
        await db.commit()
        await db.refresh(doctor)
        return doctor
    
    @staticmethod
    async def get_doctor_by_id(db: AsyncSession, doctor_id: int) -> Optional[Doctor]:
        result = await db.exec(select(Doctor).where(Doctor.id == doctor_id))
        return result.first()
    
    @staticmethod
    async def update_doctor(
        db: AsyncSession,
        doctor_id: int,
        update_data: dict
    ) -> Optional[Doctor]:
        """Update doctor information"""
        doctor = await DoctorService.get_doctor_by_id(db, doctor_id)
        if not doctor:
            return None
        
        # Update only provided fields
        for key, value in update_data.items():
            if value is not None and hasattr(doctor, key):
                setattr(doctor, key, value)
        
        await db.commit()
        await db.refresh(doctor)
        return doctor
    
    @staticmethod
    async def search_doctors(
        db: AsyncSession,
        params: DoctorSearchParams,
        include_pending: bool = False
    ) -> List[Doctor]:
        """Search doctors - only returns approved doctors unless include_pending=True"""
        try:
            query = select(Doctor)
            
            # Only show approved doctors by default
            if not include_pending:
                query = query.where(Doctor.approval_status == "approved")
            
            conditions = []
            if params.specialty:
                conditions.append(Doctor.specialty.ilike(f"%{params.specialty}%"))
            
            if params.keyword:
                conditions.append(
                    or_(
                        Doctor.disease_keywords.ilike(f"%{params.keyword}%"),
                        Doctor.name.ilike(f"%{params.keyword}%"),
                        Doctor.bio.ilike(f"%{params.keyword}%")
                    )
                )
            
            if params.city:
                conditions.append(Doctor.city.ilike(f"%{params.city}%"))
            
            if conditions:
                query = query.where(or_(*conditions))
            
            result = await db.exec(query)
            doctors = list(result.all())
            return doctors
        except Exception as e:
            print(f"Error in search_doctors: {e}")
            raise
    
    @staticmethod
    async def get_pending_doctors(db: AsyncSession) -> List[Doctor]:
        """Get all pending approval doctors"""
        query = select(Doctor).where(
            Doctor.approval_status == "pending"
        ).order_by(Doctor.created_at.desc())
        result = await db.exec(query)
        return list(result.all())
    
    @staticmethod
    async def approve_doctor(
        db: AsyncSession,
        doctor_id: int
    ) -> Optional[Doctor]:
        """Approve a doctor"""
        doctor = await DoctorService.get_doctor_by_id(db, doctor_id)
        if not doctor:
            return None
        
        doctor.approval_status = "approved"
        doctor.approved_at = datetime.utcnow()
        doctor.rejection_reason = None
        
        await db.commit()
        await db.refresh(doctor)
        return doctor
    
    @staticmethod
    async def reject_doctor(
        db: AsyncSession,
        doctor_id: int,
        rejection_reason: str
    ) -> Optional[Doctor]:
        """Reject a doctor"""
        doctor = await DoctorService.get_doctor_by_id(db, doctor_id)
        if not doctor:
            return None
        
        doctor.approval_status = "rejected"
        doctor.rejection_reason = rejection_reason
        
        await db.commit()
        await db.refresh(doctor)
        return doctor
    
    @staticmethod
    async def get_next_available_slot(
        db: AsyncSession,
        doctor_id: int
    ) -> Optional[datetime]:
        now = datetime.utcnow()
        query = select(Slot).where(
            Slot.doctor_id == doctor_id,
            Slot.status == "free",
            Slot.start_ts > now
        ).order_by(Slot.start_ts.asc()).limit(1)
        
        result = await db.exec(query)
        slot = result.first()
        return slot.start_ts if slot else None

