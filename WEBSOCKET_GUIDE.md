# WebSocket Implementation Guide

## Overview
The WebSocket in this project provides **real-time slot availability updates** to all connected clients. When a slot is booked, cancelled, or updated, all users viewing that doctor's slots see the update immediately without refreshing the page.

---

## What WebSocket Does

### Primary Function
**Real-time slot status synchronization** - When one user books an appointment, all other users viewing the same doctor's slots see the slot change from "available" to "booked" instantly.

### Use Case Example
1. **Patient A** is viewing Doctor X's available slots
2. **Patient B** books a slot at 2:00 PM with Doctor X
3. **Patient A** immediately sees that 2:00 PM slot change to "booked" status
4. No page refresh needed!

---

## Architecture

### Backend Components

#### 1. **WebSocket Manager** (`backend/websocket_manager.py`)
Manages all WebSocket connections and broadcasts updates.

```python
class WebSocketManager:
    - active_connections: Dict[str, Set[WebSocket]]  # Tracks connected clients
    - connect()      # Add new client connection
    - disconnect()   # Remove disconnected client
    - broadcast_slot_update()  # Send update to all connected clients
```

**Key Features:**
- Maintains a list of all active WebSocket connections
- Groups connections by channel (currently "slots")
- Automatically cleans up disconnected clients
- Broadcasts slot updates to all connected clients

#### 2. **WebSocket Router** (`backend/routers/websocket.py`)
FastAPI WebSocket endpoint that clients connect to.

```python
@router.websocket("/ws/slots")
async def websocket_slots(websocket: WebSocket):
    # Accepts client connections
    # Keeps connection alive
    # Handles disconnections
```

**Endpoint:** `ws://localhost:8000/ws/slots`

#### 3. **Broadcast Triggers** (`backend/routers/appointments.py`)
Sends WebSocket updates when appointments change.

**Triggered When:**
- ✅ Appointment is **booked** (normal booking)
- ✅ Appointment is **booked** (emergency booking)
- ✅ Appointment is **rescheduled** (old and new slots)
- ✅ Appointment is **cancelled** (slot becomes free)

**Example:**
```python
# After booking appointment
await websocket_manager.broadcast_slot_update(
    slot_id=slot.id,
    doctor_id=slot.doctor_id,
    status=slot.status,  # "booked" or "free"
    start_ts=slot.start_ts
)
```

---

### Frontend Components

#### 1. **WebSocket Service** (`frontend/src/services/websocketService.js`)
Client-side WebSocket connection manager.

**Features:**
- Connects to `ws://localhost:8000/ws/slots`
- Automatic reconnection (up to 5 attempts with exponential backoff)
- Event-based listener system
- Handles connection errors gracefully

**Events:**
- `connected` - WebSocket connected
- `disconnected` - WebSocket disconnected
- `slot_updated` - Slot status changed
- `error` - Connection error occurred

**Usage:**
```javascript
import websocketService from '../services/websocketService'

// Listen for slot updates
websocketService.on('slot_updated', (data) => {
  console.log('Slot updated:', data)
  // Update UI to reflect new slot status
})

// Connect
websocketService.connect()

// Disconnect when component unmounts
websocketService.disconnect()
```

#### 2. **Calendar View Component** (`frontend/src/components/CalendarView.jsx`)
Uses WebSocket to update slot display in real-time.

**How it works:**
1. Component mounts → Connect to WebSocket
2. Listen for `slot_updated` events
3. When update received → Refresh slot data
4. Component unmounts → Disconnect from WebSocket

---

## Data Flow

### When Appointment is Booked:

```
1. Patient books appointment
   ↓
2. Backend: AppointmentService.book_appointment()
   ↓
3. Backend: Slot status changed to "booked"
   ↓
4. Backend: websocket_manager.broadcast_slot_update()
   ↓
5. WebSocket: Message sent to ALL connected clients
   ↓
6. Frontend: websocketService receives "slot_updated" event
   ↓
7. Frontend: CalendarView updates slot display
   ↓
8. All users see slot change from "free" → "booked" instantly
```

### Message Format:

```json
{
  "type": "slot_updated",
  "slot_id": 123,
  "doctor_id": 5,
  "status": "booked",  // or "free", "emergency"
  "start_ts": "2024-01-15T14:00:00Z"
}
```

---

## Benefits

### 1. **Real-time Updates**
- No page refresh needed
- Instant feedback
- Better user experience

### 2. **Prevents Double Booking**
- Users see slots become unavailable immediately
- Reduces race conditions
- Better data consistency

### 3. **Multi-user Awareness**
- Multiple users can view same doctor's slots
- All see updates simultaneously
- Collaborative booking experience

---

## Current Implementation Status

### ✅ Implemented:
- WebSocket connection management
- Slot update broadcasting
- Frontend WebSocket service
- Calendar view integration
- Automatic reconnection

### ⚠️ Partially Used:
- WebSocket is set up but **not actively used** in all components
- Currently only `CalendarView.jsx` uses it
- Other pages (DoctorProfile, ReschedulePage) could benefit from it

### 🔄 Potential Improvements:
- Add WebSocket to DoctorProfile page
- Add WebSocket to ReschedulePage
- Show connection status indicator
- Handle network interruptions better

---

## Technical Details

### Connection Management

**Backend:**
- Uses FastAPI's `WebSocket` class
- Maintains connection pool in `active_connections` dict
- Automatically removes disconnected clients
- Handles connection errors gracefully

**Frontend:**
- Uses browser's native `WebSocket` API
- Exponential backoff reconnection (1s, 2s, 4s, 8s, 16s)
- Maximum 5 reconnection attempts
- Event emitter pattern for listeners

### Channel System

Currently uses a single channel: `"slots"`

**Future Enhancement:**
Could add multiple channels:
- `"slots"` - Slot updates
- `"appointments"` - Appointment changes
- `"notifications"` - System notifications

---

## Code Locations

### Backend:
- **Manager:** `backend/websocket_manager.py`
- **Router:** `backend/routers/websocket.py`
- **Triggers:** `backend/routers/appointments.py` (lines 67-75, 126-133, 157-163, 187-193)

### Frontend:
- **Service:** `frontend/src/services/websocketService.js`
- **Usage:** `frontend/src/components/CalendarView.jsx` (lines 50-54)

---

## Testing WebSocket

### 1. **Check Connection:**
```javascript
// In browser console
websocketService.on('connected', () => {
  console.log('✅ WebSocket connected!')
})
```

### 2. **Monitor Updates:**
```javascript
websocketService.on('slot_updated', (data) => {
  console.log('📡 Slot update received:', data)
})
```

### 3. **Test Broadcast:**
- Open two browser windows
- Both viewing same doctor's slots
- Book appointment in one window
- Other window should update automatically

---

## Troubleshooting

### Problem: WebSocket not connecting

**Check:**
1. Backend server running on port 8000
2. WebSocket URL correct: `ws://localhost:8000/ws/slots`
3. No firewall blocking WebSocket connections
4. Browser console for connection errors

### Problem: Updates not received

**Check:**
1. WebSocket connection established (check console logs)
2. Event listener registered: `websocketService.on('slot_updated', ...)`
3. Backend broadcasting updates (check server logs)
4. Network tab shows WebSocket messages

### Problem: Multiple connections

**Solution:**
- Ensure `websocketService.disconnect()` called on component unmount
- Check for memory leaks in connection management

---

## Summary

**WebSocket Purpose:**
- ✅ Real-time slot availability updates
- ✅ Instant synchronization across all users
- ✅ Better user experience (no refresh needed)
- ✅ Prevents double booking issues

**How it Works:**
1. Client connects to `ws://localhost:8000/ws/slots`
2. Backend maintains connection pool
3. When slot changes → Broadcast to all clients
4. Frontend receives update → Updates UI instantly

**Current Usage:**
- ✅ CalendarView component uses it
- ⚠️ Other components could benefit from it
- 🔄 Room for expansion to more features

---

## Future Enhancements

1. **Expand Usage:**
   - Add to DoctorProfile page
   - Add to ReschedulePage
   - Add to DoctorDashboard

2. **Additional Features:**
   - Real-time appointment notifications
   - Live user count on doctor pages
   - Instant feedback updates

3. **Optimization:**
   - Filter updates by doctor_id (only send relevant updates)
   - Batch multiple updates
   - Add connection status indicator

