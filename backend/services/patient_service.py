from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select
from typing import List, Optional
from backend.models.patient import Patient
from backend.schemas.patient import PatientCreate, PatientUpdate


class PatientService:
    @staticmethod
    async def create_patient(db: AsyncSession, patient_data: PatientCreate) -> Patient:
        """Create a new patient"""
        # Check if patient with email already exists
        existing = await PatientService.get_patient_by_email(db, patient_data.email)
        if existing:
            raise ValueError(f"Patient with email {patient_data.email} already exists")
        
        patient = Patient(**patient_data.model_dump())
        db.add(patient)
        await db.commit()
        await db.refresh(patient)
        return patient
    
    @staticmethod
    async def get_patient_by_id(db: AsyncSession, patient_id: int) -> Optional[Patient]:
        """Get patient by ID"""
        result = await db.exec(select(Patient).where(Patient.id == patient_id))
        return result.first()
    
    @staticmethod
    async def get_patient_by_email(db: AsyncSession, email: str) -> Optional[Patient]:
        """Get patient by email"""
        result = await db.exec(select(Patient).where(Patient.email == email))
        return result.first()
    
    @staticmethod
    async def update_patient(
        db: AsyncSession,
        patient_id: int,
        patient_data: PatientUpdate
    ) -> Optional[Patient]:
        """Update patient information"""
        patient = await PatientService.get_patient_by_id(db, patient_id)
        if not patient:
            return None
        
        update_data = patient_data.model_dump(exclude_unset=True)
        for field, value in update_data.items():
            setattr(patient, field, value)
        
        await db.commit()
        await db.refresh(patient)
        return patient
    
    @staticmethod
    async def get_all_patients(db: AsyncSession) -> List[Patient]:
        """Get all patients"""
        result = await db.exec(select(Patient).order_by(Patient.created_at.desc()))
        return list(result.all())
    
    @staticmethod
    async def search_patients(
        db: AsyncSession,
        name: Optional[str] = None,
        email: Optional[str] = None
    ) -> List[Patient]:
        """Search patients by name or email"""
        query = select(Patient)
        
        conditions = []
        if name:
            conditions.append(Patient.name.ilike(f"%{name}%"))
        if email:
            conditions.append(Patient.email.ilike(f"%{email}%"))
        
        if conditions:
            from sqlmodel import or_
            query = query.where(or_(*conditions))
        
        result = await db.exec(query.order_by(Patient.created_at.desc()))
        return list(result.all())

