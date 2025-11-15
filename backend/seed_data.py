"""
Seed script to populate database with sample doctor data
"""
import asyncio
import os
import sys
from datetime import datetime, timedelta

# Add project root to Python path
project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, project_root)

from backend.db.main import engine, init_db
from backend.models.doctor import Doctor
from backend.models.slot import Slot
from backend.models.patient import Patient
from backend.models.admin import Admin
from backend.services.admin_service import AdminService
from backend.schemas.admin import AdminCreate
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlalchemy.orm import sessionmaker


async def seed_doctors():
    """Seed sample doctors"""
    async_session_maker = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    
    doctors_data = [
        {
            "name": "Dr. Sarah Johnson",
            "specialty": "Cardiology",
            "disease_keywords": "heart disease, hypertension, chest pain, arrhythmia",
            "city": "New York",
            "clinic_address": "123 Medical Center, NY 10001",
            "avg_consult_minutes": 30,
            "bio": "Experienced cardiologist with 15 years of practice. Specializes in heart disease prevention and treatment.",
            "experience_years": 15,
            "rating_average": 4.8,
            "rating_count": 120
        },
        {
            "name": "Dr. Michael Chen",
            "specialty": "Dermatology",
            "disease_keywords": "acne, eczema, psoriasis, skin cancer, rash",
            "city": "Los Angeles",
            "clinic_address": "456 Health Plaza, LA 90001",
            "avg_consult_minutes": 20,
            "bio": "Board-certified dermatologist specializing in skin conditions and cosmetic dermatology.",
            "experience_years": 10,
            "rating_average": 4.6,
            "rating_count": 85
        },
        {
            "name": "Dr. Emily Rodriguez",
            "specialty": "Pediatrics",
            "disease_keywords": "fever, cold, flu, vaccination, child health",
            "city": "Chicago",
            "clinic_address": "789 Children's Hospital, Chicago 60601",
            "avg_consult_minutes": 25,
            "bio": "Pediatrician dedicated to children's health and wellness. 12 years of experience.",
            "experience_years": 12,
            "rating_average": 4.9,
            "rating_count": 200
        },
        {
            "name": "Dr. James Wilson",
            "specialty": "Orthopedics",
            "disease_keywords": "fracture, back pain, joint pain, sports injury, arthritis",
            "city": "New York",
            "clinic_address": "321 Orthopedic Center, NY 10002",
            "avg_consult_minutes": 30,
            "bio": "Orthopedic surgeon specializing in sports medicine and joint replacement.",
            "experience_years": 18,
            "rating_average": 4.7,
            "rating_count": 150
        },
        {
            "name": "Dr. Lisa Anderson",
            "specialty": "Neurology",
            "disease_keywords": "headache, migraine, epilepsy, stroke, memory loss",
            "city": "Boston",
            "clinic_address": "654 Neurology Clinic, Boston 02101",
            "avg_consult_minutes": 45,
            "bio": "Neurologist with expertise in headache disorders and neurological conditions.",
            "experience_years": 14,
            "rating_average": 4.8,
            "rating_count": 95
        }
    ]
    
    async with async_session_maker() as session:
        # Check if doctors already exist
        from sqlmodel import select
        result = await session.exec(select(Doctor))
        existing = result.first()
        
        if existing:
            print("Doctors already seeded. Skipping...")
            return
        
        # Create doctors (pre-approved for seed data)
        for doctor_data in doctors_data:
            doctor_data["approval_status"] = "approved"  # Pre-approve seeded doctors
            doctor = Doctor(**doctor_data)
            session.add(doctor)
        
        await session.commit()
        print(f"Seeded {len(doctors_data)} doctors (pre-approved)")
    
    await engine.dispose()


async def seed_slots():
    """Generate weekly slots for all doctors"""
    from backend.utils.slot_generator import SlotGenerator
    from backend.services.doctor_service import DoctorService
    from sqlalchemy.orm import sessionmaker
    
    async_session_maker = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    
    async with async_session_maker() as session:
        from sqlmodel import select
        result = await session.exec(select(Doctor))
        doctors = list(result.all())
        
        for doctor in doctors:
            await SlotGenerator.generate_weekly_slots(
                session,
                doctor.id,
                working_hours_start=9,
                working_hours_end=17,
                slot_duration_minutes=doctor.avg_consult_minutes
            )
            print(f"Generated slots for Dr. {doctor.name}")
    
    await engine.dispose()


async def seed_patients():
    """Seed sample patients"""
    async_session_maker = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    
    patients_data = [
        {
            "name": "John Doe",
            "email": "john.doe@example.com",
            "phone": "+1-555-0101",
            "address": "123 Main St",
            "city": "New York"
        },
        {
            "name": "Jane Smith",
            "email": "jane.smith@example.com",
            "phone": "+1-555-0102",
            "address": "456 Oak Ave",
            "city": "Los Angeles"
        },
        {
            "name": "Bob Johnson",
            "email": "bob.johnson@example.com",
            "phone": "+1-555-0103",
            "address": "789 Pine Rd",
            "city": "Chicago"
        },
        {
            "name": "Alice Williams",
            "email": "alice.williams@example.com",
            "phone": "+1-555-0104",
            "address": "321 Elm St",
            "city": "Houston"
        },
        {
            "name": "Charlie Brown",
            "email": "charlie.brown@example.com",
            "phone": "+1-555-0105",
            "address": "654 Maple Dr",
            "city": "Phoenix"
        }
    ]
    
    async with async_session_maker() as session:
        for patient_data in patients_data:
            # Check if patient already exists
            from sqlmodel import select
            result = await session.exec(select(Patient).where(Patient.email == patient_data["email"]))
            existing = result.first()
            
            if not existing:
                patient = Patient(**patient_data)
                session.add(patient)
                print(f"Created patient: {patient.name}")
        
        await session.commit()
    
    await engine.dispose()


async def seed_admin():
    """Seed initial admin user"""
    async_session_maker = sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    
    async with async_session_maker() as session:
        from sqlmodel import select
        result = await session.exec(select(Admin).limit(1))
        existing = result.first()
        
        if existing:
            print("Admin already exists. Skipping...")
            return
        
        # Create default admin
        admin_data = AdminCreate(
            username="admin",
            email="admin@healthcare.com",
            password="admin123"  # Change this in production!
        )
        
        try:
            admin = await AdminService.create_admin(session, admin_data)
            await session.commit()
            print(f"Created admin user: {admin.username}")
            print("⚠️  Default credentials: username='admin', password='admin123'")
            print("⚠️  Please change the password in production!")
        except Exception as e:
            print(f"Error creating admin: {e}")
            await session.rollback()
    
    await engine.dispose()


async def main():
    """Main seed function"""
    print("Initializing database...")
    await init_db()
    
    print("Seeding admin user...")
    await seed_admin()
    
    print("Seeding patients...")
    await seed_patients()
    
    print("Seeding doctors...")
    await seed_doctors()
    
    print("Generating slots...")
    await seed_slots()
    
    print("Seed data completed!")


if __name__ == "__main__":
    asyncio.run(main())

