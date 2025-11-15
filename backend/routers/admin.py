from fastapi import APIRouter, Depends, HTTPException, status, Header
from sqlmodel.ext.asyncio.session import AsyncSession
from typing import List, Optional
from backend.db.main import get_db
from backend.services.admin_service import AdminService
from backend.services.doctor_service import DoctorService
from backend.schemas.admin import (
    AdminLogin,
    AdminResponse,
    AdminCreate,
    DoctorApprovalRequest
)
from backend.schemas.doctor import DoctorResponse

router = APIRouter(prefix="/admin", tags=["admin"])

# Simple session storage (in production, use JWT tokens)
admin_sessions = {}


def get_current_admin(authorization: Optional[str] = Header(None)) -> str:
    """Get current admin from session token - Direct access enabled"""
    # Direct access - no authentication required
    return "admin"


@router.post("/login", response_model=dict)
async def admin_login(
    login_data: AdminLogin,
    db: AsyncSession = Depends(get_db)
):
    """Admin login"""
    try:
        admin = await AdminService.authenticate_admin(
            db, login_data.username, login_data.password
        )
        if not admin:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid username or password"
            )
        
        # Create simple session token (in production, use JWT)
        import secrets
        session_token = secrets.token_urlsafe(32)
        admin_sessions[session_token] = admin.username
        
        return {
            "access_token": session_token,
            "token_type": "bearer",
            "admin": AdminResponse.model_validate(admin)
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error during login: {str(e)}"
        )


@router.post("/register", response_model=AdminResponse, status_code=201)
async def create_admin(
    admin_data: AdminCreate,
    db: AsyncSession = Depends(get_db)
):
    """Create a new admin (for initial setup)"""
    try:
        admin = await AdminService.create_admin(db, admin_data)
        return admin
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error creating admin: {str(e)}"
        )


@router.get("/pending-doctors", response_model=List[DoctorResponse])
async def get_pending_doctors(
    db: AsyncSession = Depends(get_db)
):
    """Get all pending doctor registrations - Direct access"""
    try:
        doctors = await DoctorService.get_pending_doctors(db)
        # Convert to response format
        doctors_list = []
        for doctor in doctors:
            doctor_dict = {
                "id": doctor.id,
                "name": doctor.name,
                "email": doctor.email if hasattr(doctor, 'email') else "",
                "specialty": doctor.specialty,
                "disease_keywords": doctor.disease_keywords,
                "city": doctor.city,
                "clinic_address": doctor.clinic_address,
                "avg_consult_minutes": doctor.avg_consult_minutes,
                "bio": doctor.bio,
                "experience_years": doctor.experience_years,
                "rating_average": doctor.rating_average,
                "rating_count": doctor.rating_count,
                "approval_status": doctor.approval_status,
                "rejection_reason": doctor.rejection_reason,
                "created_at": doctor.created_at,
                "approved_at": doctor.approved_at
            }
            doctors_list.append(DoctorResponse.model_validate(doctor_dict))
        return doctors_list
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching pending doctors: {str(e)}"
        )


@router.post("/approve-doctor", response_model=DoctorResponse)
async def approve_doctor(
    request: DoctorApprovalRequest,
    db: AsyncSession = Depends(get_db)
):
    """Approve or reject a doctor registration - Direct access"""
    try:
        if request.action == "approve":
            doctor = await DoctorService.approve_doctor(db, request.doctor_id)
            if not doctor:
                raise HTTPException(status_code=404, detail="Doctor not found")
            
            # Send approval email notification
            try:
                from backend.services.email_service import EmailService
                if doctor.email:
                    EmailService.send_doctor_approval_notification(
                        doctor_email=doctor.email,
                        doctor_name=doctor.name,
                        is_approved=True
                    )
            except Exception as email_error:
                print(f"⚠️ Failed to send approval email: {email_error}")
                # Don't fail the approval if email fails
                
        elif request.action == "reject":
            if not request.rejection_reason:
                raise HTTPException(
                    status_code=400,
                    detail="Rejection reason is required when rejecting a doctor"
                )
            doctor = await DoctorService.reject_doctor(
                db, request.doctor_id, request.rejection_reason
            )
            if not doctor:
                raise HTTPException(status_code=404, detail="Doctor not found")
            
            # Send rejection email notification
            try:
                from backend.services.email_service import EmailService
                if doctor.email:
                    EmailService.send_doctor_approval_notification(
                        doctor_email=doctor.email,
                        doctor_name=doctor.name,
                        is_approved=False,
                        rejection_reason=request.rejection_reason
                    )
            except Exception as email_error:
                print(f"⚠️ Failed to send rejection email: {email_error}")
                # Don't fail the rejection if email fails
        else:
            raise HTTPException(
                status_code=400,
                detail="Action must be 'approve' or 'reject'"
            )
        
        # Convert to response format
        doctor_dict = {
            "id": doctor.id,
            "name": doctor.name,
            "email": doctor.email if hasattr(doctor, 'email') else "",
            "specialty": doctor.specialty,
            "disease_keywords": doctor.disease_keywords,
            "city": doctor.city,
            "clinic_address": doctor.clinic_address,
            "avg_consult_minutes": doctor.avg_consult_minutes,
            "bio": doctor.bio,
            "experience_years": doctor.experience_years,
            "rating_average": doctor.rating_average,
            "rating_count": doctor.rating_count,
            "approval_status": doctor.approval_status,
            "rejection_reason": doctor.rejection_reason,
            "created_at": doctor.created_at,
            "approved_at": doctor.approved_at
        }
        return DoctorResponse.model_validate(doctor_dict)
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error processing doctor approval: {str(e)}"
        )


@router.get("/all-doctors", response_model=List[DoctorResponse])
async def get_all_doctors(
    status_filter: str = "all",  # all, pending, approved, rejected
    db: AsyncSession = Depends(get_db)
):
    """Get all doctors with optional status filter - Direct access"""
    try:
        from backend.schemas.doctor import DoctorSearchParams
        from sqlmodel import select
        from backend.models.doctor import Doctor
        
        query = select(Doctor)
        if status_filter != "all":
            query = query.where(Doctor.approval_status == status_filter)
        
        result = await db.exec(query.order_by(Doctor.created_at.desc()))
        doctors = list(result.all())
        
        # Convert to response format
        doctors_list = []
        for doctor in doctors:
            doctor_dict = {
                "id": doctor.id,
                "name": doctor.name,
                "email": doctor.email if hasattr(doctor, 'email') else "",
                "specialty": doctor.specialty,
                "disease_keywords": doctor.disease_keywords,
                "city": doctor.city,
                "clinic_address": doctor.clinic_address,
                "avg_consult_minutes": doctor.avg_consult_minutes,
                "bio": doctor.bio,
                "experience_years": doctor.experience_years,
                "rating_average": doctor.rating_average,
                "rating_count": doctor.rating_count,
                "approval_status": doctor.approval_status,
                "rejection_reason": doctor.rejection_reason,
                "created_at": doctor.created_at,
                "approved_at": doctor.approved_at
            }
            doctors_list.append(DoctorResponse.model_validate(doctor_dict))
        return doctors_list
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching doctors: {str(e)}"
        )


@router.get("/statistics", response_model=dict)
async def get_statistics(
    db: AsyncSession = Depends(get_db)
):
    """Get statistics (counts of doctors and patients) - Direct access"""
    try:
        from sqlmodel import select, func
        from backend.models.doctor import Doctor
        from backend.models.patient import Patient
        
        # Count total doctors
        total_doctors_query = select(func.count(Doctor.id))
        total_doctors_result = await db.exec(total_doctors_query)
        total_doctors = total_doctors_result.one() or 0
        
        # Count approved doctors
        approved_doctors_query = select(func.count(Doctor.id)).where(Doctor.approval_status == "approved")
        approved_doctors_result = await db.exec(approved_doctors_query)
        approved_doctors = approved_doctors_result.one() or 0
        
        # Count pending doctors
        pending_doctors_query = select(func.count(Doctor.id)).where(Doctor.approval_status == "pending")
        pending_doctors_result = await db.exec(pending_doctors_query)
        pending_doctors = pending_doctors_result.one() or 0
        
        # Count rejected doctors
        rejected_doctors_query = select(func.count(Doctor.id)).where(Doctor.approval_status == "rejected")
        rejected_doctors_result = await db.exec(rejected_doctors_query)
        rejected_doctors = rejected_doctors_result.one() or 0
        
        # Count total patients
        total_patients_query = select(func.count(Patient.id))
        total_patients_result = await db.exec(total_patients_query)
        total_patients = total_patients_result.one() or 0
        
        return {
            "total_doctors": total_doctors,
            "approved_doctors": approved_doctors,
            "pending_doctors": pending_doctors,
            "rejected_doctors": rejected_doctors,
            "total_patients": total_patients
        }
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error fetching statistics: {str(e)}"
        )

