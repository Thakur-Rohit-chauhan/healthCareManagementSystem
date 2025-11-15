# Healthcare Appointment Scheduling System

A full-stack healthcare appointment scheduling system with real-time updates via WebSockets. Built with FastAPI (Python) backend and React (JavaScript) frontend.

## Project Structure

```
antzai_hackathon/
├── backend/
│   ├── alembic/              # Database migrations
│   ├── models/               # SQLModel database models
│   │   ├── doctor.py
│   │   ├── slot.py
│   │   ├── appointment.py
│   │   ├── feedback.py
│   │   └── reminder.py
│   ├── schemas/              # Pydantic request/response models
│   ├── routers/              # API endpoints
│   │   ├── doctors.py
│   │   ├── appointments.py
│   │   ├── slots.py
│   │   ├── feedback.py
│   │   └── websocket.py
│   ├── services/             # Business logic
│   │   ├── doctor_service.py
│   │   ├── slot_service.py
│   │   ├── appointment_service.py
│   │   └── feedback_service.py
│   ├── utils/                # Helper functions
│   │   └── slot_generator.py
│   ├── db/                   # Database configuration
│   ├── config.py             # Application settings
│   ├── main.py               # FastAPI application
│   ├── seed_data.py          # Database seeding script
│   └── websocket_manager.py  # WebSocket connection manager
├── frontend/
│   ├── src/
│   │   ├── components/       # Reusable React components
│   │   ├── pages/           # Page components
│   │   ├── services/        # API and WebSocket services
│   │   └── App.jsx          # Main app component
│   └── package.json
└── README.md
```

## Backend Setup

### Prerequisites

- Python 3.9+
- PostgreSQL 12+
- pip (Python package manager)

### Installation

1. **Navigate to backend directory:**
   ```bash
   cd backend
   ```

2. **Create a virtual environment (recommended):**
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. **Install dependencies:**
   ```bash
   pip install -r ../requirements.txt
   ```

4. **Configure environment variables:**
   
   Create a `.env` file in the project root with the following variables:
   ```env
   DATABASE_URL=postgresql+asyncpg://user:password@localhost:5432/healthcare_db
   SECRET_KEY=your-secret-key-here
   APP_ENV=development
   PORT=8000
   ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
   ENVIRONMENT=development
   ```

   **Note:** Replace `user`, `password`, and `healthcare_db` with your PostgreSQL credentials.

5. **Set up PostgreSQL database:**
   
   ```bash
   # Connect to PostgreSQL
   psql -U postgres
   
   # Create database
   CREATE DATABASE healthcare_db;
   
   # Exit psql
   \q
   ```

6. **Run database migrations:**
   ```bash
   cd backend
   alembic upgrade head
   ```

   If this is the first time, create an initial migration:
   ```bash
   cd backend
   alembic revision --autogenerate -m "Initial migration"
   alembic upgrade head
   ```

7. **Seed the database (optional):**
   ```bash
   cd backend
   python seed_data.py
   ```
   
   **Note:** Make sure you're in the `backend` directory when running `seed_data.py` as it handles the path setup internally.

   This will create sample doctors and generate weekly slots for them.

### Running the Backend

**Option 1: Run from project root (Recommended)**
```bash
# From project root directory
cd /Users/rohitchauhan/Desktop/antzai_hackathon
uvicorn backend.main:app --reload --port 8000
```

**Option 2: Use the run script**
```bash
cd backend
python run.py
```

**Option 3: Set PYTHONPATH**
```bash
cd backend
PYTHONPATH=.. uvicorn main:app --reload --port 8000
```

The API will be available at `http://localhost:8000`

API documentation (Swagger UI) is available at `http://localhost:8000/docs`

## Frontend Setup

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

1. **Navigate to frontend directory:**
   ```bash
   cd frontend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Create environment file (optional):**
   
   Create a `.env` file in the frontend directory:
   ```env
   VITE_API_URL=http://localhost:8000
   VITE_WS_URL=ws://localhost:8000/ws/slots
   ```

### Running the Frontend

```bash
npm run dev
```

The frontend will be available at `http://localhost:5173`

## Database Schema

### Tables

#### `doctors`
- `id` (Primary Key)
- `name` (String)
- `specialty` (String, indexed)
- `disease_keywords` (String) - Comma-separated keywords
- `city` (String, indexed)
- `clinic_address` (String)
- `avg_consult_minutes` (Integer, default: 30)
- `bio` (String)
- `experience_years` (Integer)
- `rating_average` (Float, default: 0.0)
- `rating_count` (Integer, default: 0)
- `created_at` (DateTime)

#### `slots`
- `id` (Primary Key)
- `doctor_id` (Foreign Key → doctors.id, indexed)
- `start_ts` (DateTime, indexed)
- `end_ts` (DateTime)
- `status` (String: "free", "booked", "emergency", indexed)
- `appointment_id` (Foreign Key → appointments.id, nullable)
- `created_at` (DateTime)

#### `appointments`
- `id` (Primary Key)
- `slot_id` (Foreign Key → slots.id, indexed)
- `doctor_id` (Foreign Key → doctors.id, indexed)
- `patient_id` (Integer, indexed)
- `is_emergency` (Boolean, default: false)
- `reason` (String)
- `status` (String: "scheduled", "cancelled", "completed", "rescheduled", indexed)
- `created_at` (DateTime)
- `completed_at` (DateTime, nullable)

#### `feedbacks`
- `id` (Primary Key)
- `appointment_id` (Foreign Key → appointments.id, indexed)
- `doctor_id` (Foreign Key → doctors.id, indexed)
- `patient_id` (Integer, indexed)
- `rating` (Integer, 1-5)
- `comment` (String)
- `created_at` (DateTime)

#### `reminders`
- `id` (Primary Key)
- `appointment_id` (Foreign Key → appointments.id, indexed)
- `sent_at` (DateTime, nullable)
- `reminder_type` (String)
- `created_at` (DateTime)

## API Endpoints

### Doctors

- `GET /doctors` - Search doctors
  - Query parameters: `specialty`, `keyword`, `city`
  - Returns: List of doctors

- `GET /doctors/{doctor_id}` - Get doctor profile
  - Returns: Doctor details with next available slot and feedbacks

### Slots

- `GET /doctors/{doctor_id}/slots?date=YYYY-MM-DD` - Get slots by date
  - Returns: List of slots for the specified date

### Appointments

- `POST /book` - Book a normal appointment
  - Body: `{ slot_id, doctor_id, patient_id, reason }`
  - Returns: Created appointment

- `POST /book/emergency` - Book an emergency appointment
  - Body: `{ doctor_id, patient_id, reason }`
  - Returns: Created appointment (finds earliest available slot)

- `POST /reschedule` - Reschedule an appointment
  - Body: `{ appointment_id, new_slot_id }`
  - Returns: Updated appointment

- `POST /cancel` - Cancel an appointment
  - Body: `{ appointment_id }`
  - Returns: Updated appointment

- `GET /appointments?patient_id={id}` - Get patient appointments
  - Returns: List of appointments for the patient

- `GET /appointment/{id}` - Get appointment details
  - Returns: Appointment details

- `GET /video/{appointment_id}` - Mock telemedicine endpoint
  - Returns: Mock meeting link

### Feedback

- `POST /feedback` - Submit feedback
  - Body: `{ appointment_id, doctor_id, patient_id, rating, comment }`
  - Returns: Created feedback

- `GET /doctor/{doctor_id}/feedback` - Get feedback for a doctor
  - Returns: List of feedbacks

### WebSocket

- `WS /ws/slots` - Real-time slot updates
  - Broadcasts slot status changes (booked, cancelled, rescheduled)

## Real-time Updates

The system uses WebSockets to broadcast slot updates in real-time. When a slot is booked, cancelled, or rescheduled, all connected clients receive an update with the following format:

```json
{
  "type": "slot_updated",
  "slot_id": 123,
  "doctor_id": 45,
  "status": "booked",
  "start_ts": "2024-01-15T10:00:00Z"
}
```

### WebSocket Event Schema

- **Connection:** Clients connect to `ws://localhost:8000/ws/slots`
- **Message Types:**
  - `slot_updated` - Slot status changed
  - `ack` - Acknowledgment message

## Slot Auto-Generation

The system includes a utility to automatically generate weekly slots for doctors:

### Features

- **Working Hours:** Configurable start and end times (default: 9 AM - 5 PM)
- **Slot Duration:** Based on doctor's `avg_consult_minutes`
- **Holiday Skipping:** Option to skip weekends
- **Weekly Generation:** Generates slots for the next 7 days

### Usage

```python
from backend.utils.slot_generator import SlotGenerator

await SlotGenerator.generate_weekly_slots(
    db=db,
    doctor_id=1,
    working_hours_start=9,
    working_hours_end=17,
    slot_duration_minutes=30,
    skip_holidays=True
)
```

## Booking Logic

### Normal Booking

1. Check if slot status is "free"
2. Create appointment record
3. Update slot status to "booked" and set `appointment_id`
4. Broadcast update via WebSocket

### Emergency Booking

1. Find earliest free slot within next 1-3 days
2. Mark slot as "booked" with `is_emergency=true`
3. Create appointment
4. Broadcast update via WebSocket

### Reschedule

1. Verify new slot is free
2. Free old slot (status="free", appointment_id=NULL)
3. Book new slot (status="booked", appointment_id=appointment_id)
4. Update appointment with new slot_id and status="rescheduled"
5. Broadcast updates for both slots via WebSocket

### Cancel

1. Update appointment status to "cancelled"
2. Free the slot (status="free", appointment_id=NULL)
3. Broadcast update via WebSocket

## Feedback Mechanism

### How It Works

1. Patients can submit feedback after appointment completion
2. Feedback includes:
   - Rating (1-5 stars)
   - Optional comment
3. Doctor's average rating is automatically recalculated
4. Feedback is displayed on doctor profile page

### Endpoints

- `POST /feedback` - Submit feedback
- `GET /doctor/{doctor_id}/feedback` - Get all feedback for a doctor

## Reminder Logic

The reminder system is designed to create reminder records for appointments. The logic:

1. **Trigger:** Background task checks appointments
2. **Condition:** When `appointment.start_ts - current_time <= X hours`
3. **Action:** Create reminder record in database
4. **Future Enhancement:** Can be extended to send email/SMS notifications

### Reminder Types

- `appointment_reminder` - Standard appointment reminder
- `reschedule_reminder` - Reminder for rescheduled appointments

## Frontend Pages

### Doctor Landing (`/doctors`)
- Search and filter doctors by specialty, keyword, or city
- Display list of doctors with ratings and next available slots
- Click to view doctor profile

### Patient Landing (`/patients`)
- Search bar to find doctors
- Link to view appointment history

### Doctor Profile (`/doctor/:id`)
- Full doctor information
- Calendar view of available slots
- Book normal or emergency appointments
- View reviews and feedback

### Patient Appointments (`/patient/:patient_id/appointments`)
- List of all appointments (upcoming and past)
- Actions: Cancel, Reschedule, Provide Feedback
- Link to telemedicine page

### Reschedule Page (`/reschedule/:appointment_id`)
- Calendar view to select new slot
- Confirm reschedule action

### Telemedicine Mock (`/video/:appointment_id`)
- Mock video consultation interface
- Shows appointment time and countdown
- Placeholder for video call integration

## Testing

### Backend Tests

```bash
cd backend
pytest
```

### Frontend Tests

```bash
cd frontend
npm test
```

## Deployment

### Backend

1. Set `ENVIRONMENT=production` in `.env`
2. Update `DATABASE_URL` with production database
3. Set secure `SECRET_KEY`
4. Configure `ALLOWED_ORIGINS` with production frontend URL
5. Run migrations: `alembic upgrade head`

### Frontend

1. Update `VITE_API_URL` and `VITE_WS_URL` in `.env`
2. Build: `npm run build`
3. Deploy `dist/` folder to hosting service

## Environment Variables

### Backend

- `DATABASE_URL` - PostgreSQL connection string
- `SECRET_KEY` - Secret key for JWT/session management
- `APP_ENV` - Application environment (development/production)
- `PORT` - Server port (default: 8000)
- `ALLOWED_ORIGINS` - Comma-separated list of allowed CORS origins
- `ENVIRONMENT` - Environment setting

### Frontend

- `VITE_API_URL` - Backend API URL (default: http://localhost:8000)
- `VITE_WS_URL` - WebSocket URL (default: ws://localhost:8000/ws/slots)

## Troubleshooting

### Database Connection Issues

- Verify PostgreSQL is running
- Check `DATABASE_URL` format: `postgresql+asyncpg://user:password@host:port/dbname`
- Ensure database exists

### WebSocket Connection Issues

- Verify backend is running
- Check CORS settings
- Ensure WebSocket endpoint is accessible

## License

MIT License

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## Support

For issues and questions, please open an issue on the repository.

