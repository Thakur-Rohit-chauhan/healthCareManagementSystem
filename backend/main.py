from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.config import Config
from backend.db.main import init_db
from backend.routers import doctors, appointments, slots, feedback, websocket, patients, admin
from backend.models import Doctor, Slot, Appointment, Feedback, Reminder, Patient

app = FastAPI(
    title="Healthcare Appointment System",
    description="Full-stack Healthcare Appointment Scheduling System API",
    version="1.0.0"
)

# CORS configuration
allowed_origins = Config.ALLOWED_ORIGINS.split(",") if Config.ALLOWED_ORIGINS else ["*"]
# Clean up origins (remove whitespace)
allowed_origins = [origin.strip() for origin in allowed_origins if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins if allowed_origins != ["*"] else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)

# Include routers
app.include_router(doctors.router)
app.include_router(slots.router)
app.include_router(appointments.router)
app.include_router(feedback.router)
app.include_router(patients.router)
app.include_router(admin.router)
app.include_router(websocket.router)


@app.on_event("startup")
async def startup_event():
    """Initialize database on startup"""
    try:
        await init_db()
        print("✓ Database initialized successfully")
    except Exception as e:
        print(f"⚠ Warning: Database initialization failed: {e}")
        print("⚠ Server will continue, but database operations may fail")
        print("⚠ Please ensure PostgreSQL is running and DATABASE_URL is correct")
    
    # Start reminder service
    try:
        from backend.services.reminder_service import start_reminder_service
        start_reminder_service()
    except Exception as e:
        print(f"⚠ Warning: Reminder service failed to start: {e}")


@app.get("/")
async def root():
    return {
        "message": "Healthcare Appointment System API",
        "docs": "/docs",
        "version": "1.0.0"
    }


@app.get("/health")
async def health_check():
    return {"status": "healthy"}

