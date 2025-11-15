from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import select
from typing import Optional
from passlib.context import CryptContext
from backend.models.admin import Admin
from backend.schemas.admin import AdminCreate

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


class AdminService:
    @staticmethod
    def verify_password(plain_password: str, hashed_password: str) -> bool:
        """Verify a password against its hash"""
        return pwd_context.verify(plain_password, hashed_password)
    
    @staticmethod
    def get_password_hash(password: str) -> str:
        """Hash a password"""
        return pwd_context.hash(password)
    
    @staticmethod
    async def create_admin(db: AsyncSession, admin_data: AdminCreate) -> Admin:
        """Create a new admin user"""
        # Check if admin already exists
        existing = await AdminService.get_admin_by_username(db, admin_data.username)
        if existing:
            raise ValueError(f"Admin with username {admin_data.username} already exists")
        
        existing_email = await AdminService.get_admin_by_email(db, admin_data.email)
        if existing_email:
            raise ValueError(f"Admin with email {admin_data.email} already exists")
        
        hashed_password = AdminService.get_password_hash(admin_data.password)
        admin = Admin(
            username=admin_data.username,
            email=admin_data.email,
            hashed_password=hashed_password
        )
        db.add(admin)
        await db.commit()
        await db.refresh(admin)
        return admin
    
    @staticmethod
    async def get_admin_by_username(db: AsyncSession, username: str) -> Optional[Admin]:
        """Get admin by username"""
        result = await db.exec(select(Admin).where(Admin.username == username))
        return result.first()
    
    @staticmethod
    async def get_admin_by_email(db: AsyncSession, email: str) -> Optional[Admin]:
        """Get admin by email"""
        result = await db.exec(select(Admin).where(Admin.email == email))
        return result.first()
    
    @staticmethod
    async def authenticate_admin(db: AsyncSession, username: str, password: str) -> Optional[Admin]:
        """Authenticate an admin user"""
        admin = await AdminService.get_admin_by_username(db, username)
        if not admin:
            return None
        if not AdminService.verify_password(password, admin.hashed_password):
            return None
        if not admin.is_active:
            return None
        return admin

