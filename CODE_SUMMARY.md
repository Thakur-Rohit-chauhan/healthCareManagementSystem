# Healthcare Appointment System - Code Summary

## Project Overview
A full-stack Healthcare Appointment Scheduling System built with FastAPI (backend) and React (frontend), featuring doctor registration, patient management, appointment booking, and admin approval workflows.

---

## Backend Files

### 1. `backend/main.py`
**Purpose**: FastAPI application entry point and configuration

**Key Features**:
- Initializes FastAPI app with CORS middleware
- Includes all routers (doctors, appointments, slots, feedback, patients, admin, websocket)
- Database initialization on startup
- Starts background reminder service for appointment notifications
- Health check endpoint

**Key Components**:
- CORS configuration for frontend access
- Startup event handler for DB initialization
- Reminder service integration

---

### 2. `backend/config.py`
**Purpose**: Application configuration and environment variables

**Key Features**:
- Loads settings from `.env` file
- Database URL configuration
- JWT secret key for authentication
- Email SMTP settings (Gmail)
- CORS allowed origins
- Environment settings (development/production)

**Configuration Variables**:
- `DATABASE_URL`: PostgreSQL connection string
- `SECRET_KEY`: JWT token secret
- `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USERNAME`, `EMAIL_PASSWORD`: SMTP settings
- `FRONTEND_URL`: Frontend application URL

---

### 3. `backend/models/doctor.py`
**Purpose**: Doctor database model definition

**Key Features**:
- SQLModel table definition for doctors
- Approval status enum (pending, approved, rejected)
- Doctor profile fields (name, email, specialty, city, clinic address, etc.)
- Relationships with slots, appointments, and feedbacks
- Timestamps (created_at, approved_at)

**Fields**:
- Basic info: name, email, specialty, city, clinic_address
- Professional: experience_years, avg_consult_minutes, bio
- Approval: approval_status, rejection_reason, approved_at
- Ratings: rating_average, rating_count

---

### 4. `backend/models/patient.py`
**Purpose**: Patient database model definition

**Key Features**:
- Patient profile information
- Contact details (email, phone, address)
- Timestamps for registration tracking

**Fields**:
- name, email, phone, address
- created_at timestamp

---

### 5. `backend/models/slot.py`
**Purpose**: Time slot model for doctor availability

**Key Features**:
- Slot status enum (free, booked, emergency)
- Time range (start_ts, end_ts)
- Links to doctor and appointment
- Status tracking

**Fields**:
- doctor_id, start_ts, end_ts, status
- appointment_id (nullable)

---

### 6. `backend/models/appointment.py`
**Purpose**: Appointment booking model

**Key Features**:
- Links patient, doctor, and slot
- Emergency flag for urgent appointments
- Status tracking (scheduled, completed, cancelled)
- Reason for visit

**Fields**:
- patient_id, doctor_id, slot_id
- is_emergency, reason, status
- created_at, completed_at

---

### 7. `backend/routers/doctors.py`
**Purpose**: Doctor-related API endpoints

**Key Endpoints**:
- `POST /doctors` - Register new doctor (requires admin approval)
- `GET /doctors` - Search doctors (only approved)
- `GET /doctors/{id}` - Get doctor profile
- `GET /doctors/{id}/slots` - Get doctor's slots by date
- `GET /doctors/{id}/appointments` - Get doctor's appointments with patient details
- `PUT /doctors/{id}` - Update doctor profile

**Key Features**:
- Doctor registration with pending status
- Profile management
- Slot and appointment retrieval
- Email field included in responses

---

### 8. `backend/routers/patients.py`
**Purpose**: Patient-related API endpoints

**Key Endpoints**:
- `POST /patients` - Register new patient
- `GET /patients/{id}` - Get patient profile with appointments
- `GET /patients` - Get all patients (for admin)
- `PUT /patients/{id}` - Update patient profile

**Key Features**:
- Patient registration
- Profile management
- Appointment history retrieval

---

### 9. `backend/routers/appointments.py`
**Purpose**: Appointment booking and management endpoints

**Key Endpoints**:
- `POST /appointments/book` - Book normal appointment
- `POST /appointments/book/emergency` - Book emergency appointment
- `POST /appointments/reschedule` - Reschedule appointment
- `POST /appointments/cancel` - Cancel appointment
- `GET /appointments/appointments` - Get patient's appointments

**Key Features**:
- Normal and emergency booking
- Email notifications on booking
- WebSocket updates for real-time slot changes
- Rescheduling and cancellation

---

### 10. `backend/routers/slots.py`
**Purpose**: Time slot management endpoints

**Key Endpoints**:
- `POST /slots` - Create new time slot
- `DELETE /slots/{id}` - Delete slot
- `GET /slots/{id}` - Get slot details

**Key Features**:
- Slot creation with 1-week constraint
- Duplicate prevention
- Timezone-aware datetime handling
- Slot deletion

---

### 11. `backend/routers/admin.py`
**Purpose**: Admin dashboard and doctor approval endpoints

**Key Endpoints**:
- `GET /admin/pending-doctors` - Get pending doctor registrations
- `POST /admin/approve-doctor` - Approve or reject doctor
- `GET /admin/all-doctors` - Get all doctors with status filter
- `GET /admin/statistics` - Get system statistics (counts)

**Key Features**:
- Doctor approval/rejection workflow
- Email notifications on approval/rejection
- Statistics dashboard (total doctors, patients, etc.)
- Direct access (no authentication required)

---

### 12. `backend/services/doctor_service.py`
**Purpose**: Business logic for doctor operations

**Key Methods**:
- `create_doctor()` - Create new doctor with pending status
- `approve_doctor()` - Approve doctor registration
- `reject_doctor()` - Reject doctor with reason
- `get_pending_doctors()` - Get all pending doctors
- `search_doctors()` - Search approved doctors
- `update_doctor()` - Update doctor profile

**Key Features**:
- Approval workflow management
- Doctor search and filtering
- Profile updates

---

### 13. `backend/services/patient_service.py`
**Purpose**: Business logic for patient operations

**Key Methods**:
- `create_patient()` - Register new patient
- `get_patient_by_id()` - Get patient by ID
- `get_patient_by_email()` - Get patient by email
- `get_all_patients()` - Get all patients
- `search_patients()` - Search patients by name/email
- `update_patient()` - Update patient profile

**Key Features**:
- Patient registration
- Profile management
- Search functionality

---

### 14. `backend/services/appointment_service.py`
**Purpose**: Business logic for appointment operations

**Key Methods**:
- `book_appointment()` - Book normal appointment
- `book_emergency_appointment()` - Find and book earliest available slot
- `reschedule_appointment()` - Move appointment to new slot
- `cancel_appointment()` - Cancel appointment
- `get_doctor_appointments()` - Get all appointments for a doctor
- `get_patient_appointments()` - Get all appointments for a patient

**Key Features**:
- Slot availability checking
- Emergency slot finding (next 3 days)
- Appointment status management
- Timezone-aware datetime handling

---

### 15. `backend/services/slot_service.py`
**Purpose**: Business logic for time slot operations

**Key Methods**:
- `create_slot()` - Create new slot with duplicate prevention
- `get_slot_by_id()` - Get slot by ID
- `get_slots_by_doctor_and_date()` - Get slots for doctor on specific date
- `find_earliest_free_slot()` - Find earliest available slot for emergency

**Key Features**:
- Duplicate slot prevention (time range check)
- 1-week constraint enforcement
- Timezone-aware datetime handling
- Slot status management

---

### 16. `backend/services/email_service.py`
**Purpose**: Email notification service via SMTP

**Key Methods**:
- `send_email()` - Generic email sending
- `send_doctor_approval_notification()` - Approval/rejection emails
- `send_emergency_appointment_notification()` - Emergency booking emails
- `send_appointment_reminder()` - 24-hour reminder emails
- `send_new_appointment_confirmation()` - Regular booking confirmation

**Key Features**:
- Gmail SMTP integration
- HTML email templates
- Error handling (doesn't fail operations if email fails)
- Rich email content with styling

---

### 17. `backend/services/reminder_service.py`
**Purpose**: Background service for appointment reminders

**Key Features**:
- Runs every hour
- Checks for appointments 24 hours in advance
- Sends reminder emails to patients and doctors
- Prevents duplicate reminders using Reminder table
- Async background task

---

### 18. `backend/db/main.py`
**Purpose**: Database connection and initialization

**Key Features**:
- Async PostgreSQL connection with SSL
- SQLModel metadata creation
- Database session management
- Connection pooling

---

## Frontend Files

### 19. `frontend/src/pages/HomePage.jsx`
**Purpose**: Main landing page with portal access

**Key Features**:
- Patient portal access (by ID)
- Doctor portal access (by ID)
- Admin portal access
- Patient registration form
- Doctor registration form (requires admin approval)
- Direct navigation to portals

**Components**:
- Patient login/registration
- Doctor login/registration
- Admin dashboard link

---

### 20. `frontend/src/pages/PatientAppointments.jsx`
**Purpose**: Patient dashboard showing appointments

**Key Features**:
- Displays all patient appointments
- Appointment details (doctor, time, reason)
- Cancel appointment functionality
- Feedback submission
- Reschedule appointment
- Emergency booking option

**Components**:
- Appointment list with status badges
- Action buttons (cancel, reschedule, feedback)
- Emergency booking modal

---

### 21. `frontend/src/pages/DoctorDashboard.jsx`
**Purpose**: Doctor dashboard for profile and slot management

**Key Features**:
- Profile editing
- Time slot creation (calendar grid view)
- Slot management (view, delete)
- Appointment viewing with patient details
- 1-week slot constraint
- Weekend slot support (Saturday/Sunday)
- Duplicate slot prevention

**Components**:
- Profile section (view/edit)
- Slot creation modal (calendar grid)
- Slot display (grouped by date/time)
- Patient details modal (clickable booked slots)

---

### 22. `frontend/src/pages/AdminDashboard.jsx`
**Purpose**: Admin dashboard for system management

**Key Features**:
- Statistics cards (total doctors, patients, etc.)
- Tabbed interface (Overview, Doctors, Patients, Verification)
- Doctor list with status badges
- Patient list with details
- Doctor verification section (approve/reject)
- Email notifications on approval/rejection

**Components**:
- Statistics overview
- Doctors table
- Patients table
- Verification workflow with rejection modal

---

### 23. `frontend/src/pages/DoctorLanding.jsx`
**Purpose**: Doctor browsing and selection for patients

**Key Features**:
- Search doctors by specialty, keyword, city
- Doctor cards with details
- View doctor profile
- Book appointment
- Emergency booking option

**Components**:
- Search filters
- Doctor grid/list view
- Doctor profile modal
- Booking forms

---

### 24. `frontend/src/pages/DoctorProfile.jsx`
**Purpose**: Individual doctor profile page

**Key Features**:
- Doctor information display
- Available slots calendar
- Book appointment form
- Emergency booking option
- Doctor feedback/reviews

**Components**:
- Doctor details
- Slot calendar
- Booking interface

---

### 25. `frontend/src/pages/ReschedulePage.jsx`
**Purpose**: Appointment rescheduling interface

**Key Features**:
- View current appointment
- Browse available slots
- Select new slot
- Confirm rescheduling

**Components**:
- Current appointment display
- Available slots calendar
- Reschedule confirmation

---

### 26. `frontend/src/services/apiService.js`
**Purpose**: API client service for backend communication

**Key Services**:
- `doctorService` - Doctor-related API calls
- `patientService` - Patient-related API calls
- `appointmentService` - Appointment booking API calls
- `slotService` - Slot management API calls
- `adminService` - Admin dashboard API calls
- `feedbackService` - Feedback submission API calls

**Key Features**:
- Axios-based HTTP client
- Centralized API base URL
- Error handling
- Direct access support (no auth tokens)

---

## Key Features Summary

### Authentication & Access
- Direct portal access by ID (no login required)
- Admin approval workflow for doctors
- Session-based admin access (optional)

### Appointment System
- Normal appointment booking
- Emergency appointment booking (finds earliest slot)
- Appointment rescheduling
- Appointment cancellation
- 24-hour email reminders

### Slot Management
- 1-week availability window
- Weekend support (Saturday/Sunday)
- Duplicate prevention (frontend + backend)
- Calendar grid interface for bulk creation

### Email Notifications
- Doctor approval/rejection emails
- Appointment confirmations
- Emergency appointment notifications
- 24-hour reminders

### Admin Features
- Statistics dashboard
- Doctor approval/rejection
- Complete doctor and patient lists
- System overview

---

## Technology Stack

**Backend**:
- FastAPI (Python web framework)
- SQLModel (ORM)
- PostgreSQL (database)
- AsyncPG (async database driver)
- SMTP (email service)

**Frontend**:
- React (UI framework)
- Vite (build tool)
- TailwindCSS (styling)
- Axios (HTTP client)
- date-fns (date utilities)
- React Router (routing)

---

## Database Schema

**Tables**:
- `doctors` - Doctor profiles and approval status
- `patients` - Patient information
- `slots` - Time slot availability
- `appointments` - Appointment bookings
- `feedbacks` - Patient feedback/reviews
- `reminders` - Reminder tracking
- `admins` - Admin users

---

## Environment Variables

Required `.env` variables:
- `DATABASE_URL` - PostgreSQL connection string
- `SECRET_KEY` - JWT secret key
- `EMAIL_PASSWORD` - Gmail app password for SMTP
- `ALLOWED_ORIGINS` - CORS allowed origins

---

## Deployment Notes

- Backend runs on port 8000 (default)
- Frontend runs on port 5173 (Vite default)
- Database requires SSL connection (Neon PostgreSQL)
- Email service uses Gmail SMTP
- Background reminder service runs continuously

