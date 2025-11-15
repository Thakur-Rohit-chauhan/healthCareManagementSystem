import ssl
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.orm import sessionmaker
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import SQLModel
from backend.config import Config
from backend.models import Doctor, Slot, Appointment, Feedback, Reminder, Patient, Admin

# Create secure SSL context for Neon (requires SSL)
# Neon databases require SSL connections
ssl_context = ssl.create_default_context()
ssl_context.check_hostname = False  # Neon uses self-signed certs
ssl_context.verify_mode = ssl.CERT_NONE  # For development, can be CERT_REQUIRED in production
connect_args = {"ssl": ssl_context}

# Engine with environment-appropriate SSL configuration
engine = create_async_engine(
    Config.DATABASE_URL,
    echo=Config.ENVIRONMENT == "development",
    connect_args=connect_args,
    pool_pre_ping=True
)

async def init_db() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)

async def get_db() -> AsyncSession:
    async_session = sessionmaker(
        engine, class_=AsyncSession, expire_on_commit=False
    )
    async with async_session() as session:
        try:
            yield session
        except Exception as e:
            await session.rollback()
            raise
        finally:
            await session.close()