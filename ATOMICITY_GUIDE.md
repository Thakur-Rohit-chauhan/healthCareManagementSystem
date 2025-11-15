# Appointment Atomicity Guide

## Overview
This document explains how appointment booking operations are made **atomic** (all-or-nothing) to prevent data inconsistencies, double bookings, and race conditions.

---

## Current Atomicity Mechanisms

### 1. **Database Transactions**

All appointment operations use **database transactions** with commit/rollback:

```python
async def book_appointment(db, appointment_data):
    try:
        # 1. Check slot availability
        slot = await SlotService.get_slot_by_id(db, appointment_data.slot_id)
        if not slot or slot.status != "free":
            return None
        
        # 2. Create appointment
        appointment = Appointment(**appointment_data.model_dump())
        db.add(appointment)
        await db.flush()  # Get appointment.id without committing
        
        # 3. Update slot status
        slot.status = "booked"
        slot.appointment_id = appointment.id
        
        # 4. Commit transaction (atomic)
        await db.commit()
        return appointment
        
    except Exception:
        # 5. Rollback on any error (atomic)
        await db.rollback()
        raise
```

**How It Works:**
- All database operations happen within a **single transaction**
- `db.commit()` makes all changes permanent **atomically**
- `db.rollback()` undoes all changes if any error occurs
- Either **all operations succeed** or **all are rolled back**

---

### 2. **Transaction Flow**

```
START TRANSACTION
    ↓
Check slot is free
    ↓
Create appointment record
    ↓
Update slot status to "booked"
    ↓
COMMIT (all changes saved together)
    OR
ROLLBACK (all changes undone)
```

**Key Point:** The entire operation is atomic - you can't have an appointment without the slot being marked as booked, and vice versa.

---

### 3. **Current Implementation Details**

#### A. **Normal Booking** (`book_appointment`)

```python
# Step 1: Validation (within transaction)
slot = await SlotService.get_slot_by_id(db, slot_id)
if slot.status != "free":
    return None  # Slot already booked

# Step 2: Create appointment (not yet committed)
appointment = Appointment(...)
db.add(appointment)
await db.flush()  # Get ID but don't commit

# Step 3: Update slot (not yet committed)
slot.status = "booked"
slot.appointment_id = appointment.id

# Step 4: Atomic commit
await db.commit()  # Both changes saved together
```

#### B. **Rescheduling** (`reschedule_appointment`)

```python
try:
    # Free old slot
    old_slot.status = "free"
    old_slot.appointment_id = None
    
    # Book new slot
    new_slot.status = "booked"
    new_slot.appointment_id = appointment_id
    
    # Update appointment
    appointment.slot_id = new_slot_id
    
    await db.commit()  # All three changes atomic
except Exception:
    await db.rollback()  # Undo all if any fails
```

#### C. **Cancellation** (`cancel_appointment`)

```python
try:
    # Free the slot
    slot.status = "free"
    slot.appointment_id = None
    
    # Update appointment
    appointment.status = "cancelled"
    
    await db.commit()  # Both changes atomic
except Exception:
    await db.rollback()
```

---

## Potential Race Condition Issue

### ⚠️ **Current Limitation**

The current implementation has a **potential race condition**:

**Scenario:**
1. **User A** checks slot → status is "free" ✅
2. **User B** checks slot → status is "free" ✅ (same time)
3. **User A** books → slot becomes "booked"
4. **User B** books → slot becomes "booked" (overwrites User A's booking!)

**Problem:** Between checking and booking, another user can book the same slot.

### **Why It Happens:**

```python
# Step 1: Check (no lock)
slot = await SlotService.get_slot_by_id(db, slot_id)
if slot.status != "free":
    return None

# ⚠️ GAP: Another user could book here!

# Step 2: Book (no lock)
slot.status = "booked"
await db.commit()
```

**The check and update are not atomic together** - there's a gap where another transaction can interfere.

---

## Solution: Database-Level Locking

### **Option 1: SELECT FOR UPDATE (Recommended)**

Use PostgreSQL's `SELECT FOR UPDATE` to lock the row during the transaction:

```python
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

async def book_appointment_atomic(db: AsyncSession, appointment_data):
    try:
        # Lock the slot row for update (prevents other transactions)
        query = select(Slot).where(
            Slot.id == appointment_data.slot_id
        ).with_for_update()  # ← Locks the row
        
        result = await db.exec(query)
        slot = result.first()
        
        if not slot or slot.status != "free":
            return None  # Slot not available
        
        # Now we have exclusive lock - no one else can modify this slot
        # Create appointment
        appointment = Appointment(**appointment_data.model_dump())
        db.add(appointment)
        await db.flush()
        
        # Update slot (we have the lock, so this is safe)
        slot.status = "booked"
        slot.appointment_id = appointment.id
        
        await db.commit()  # Lock released on commit
        return appointment
        
    except Exception:
        await db.rollback()  # Lock released on rollback
        raise
```

**How SELECT FOR UPDATE Works:**
- Locks the row when selected
- Other transactions must wait until lock is released
- Lock is released on commit or rollback
- Prevents concurrent modifications

---

### **Option 2: Optimistic Locking**

Use version numbers or timestamps to detect conflicts:

```python
# Add version column to Slot model
class Slot(SQLModel, table=True):
    version: int = Field(default=0)  # Version number

async def book_appointment_optimistic(db, appointment_data):
    slot = await SlotService.get_slot_by_id(db, slot_id)
    original_version = slot.version
    
    if slot.status != "free":
        return None
    
    # Update with version check
    result = await db.exec(
        update(Slot)
        .where(Slot.id == slot_id)
        .where(Slot.version == original_version)  # Only update if version matches
        .values(status="booked", version=Slot.version + 1)
    )
    
    if result.rowcount == 0:
        # Version changed - someone else booked it
        raise ValueError("Slot was booked by another user")
```

---

### **Option 3: Database Constraints**

Use unique constraints to prevent double booking:

```python
# In Slot model
class Slot(SQLModel, table=True):
    # Add unique constraint on (doctor_id, start_ts, status='booked')
    # This prevents multiple booked slots at same time
    pass
```

**PostgreSQL:**
```sql
CREATE UNIQUE INDEX unique_booked_slot 
ON slots (doctor_id, start_ts) 
WHERE status = 'booked';
```

---

## Current Protection Mechanisms

### ✅ **What's Currently Protected:**

1. **Transaction Atomicity**
   - All-or-nothing operations
   - Rollback on errors
   - No partial updates

2. **Status Check**
   - Verifies slot is "free" before booking
   - Returns None if slot is already booked

3. **WebSocket Updates**
   - Real-time slot status updates
   - Users see changes immediately
   - Reduces chance of booking unavailable slots

4. **Frontend Validation**
   - Client-side checks before sending request
   - Shows only available slots
   - Prevents unnecessary API calls

### ⚠️ **What's NOT Fully Protected:**

1. **Race Conditions**
   - Two users booking same slot simultaneously
   - No row-level locking
   - Check-then-act gap

2. **Concurrent Updates**
   - Multiple transactions can read same state
   - Last write wins (not ideal)

---

## Recommended Improvements

### **Priority 1: Add SELECT FOR UPDATE**

Update `SlotService.get_slot_by_id` to support locking:

```python
@staticmethod
async def get_slot_by_id(
    db: AsyncSession, 
    slot_id: int, 
    for_update: bool = False
) -> Optional[Slot]:
    query = select(Slot).where(Slot.id == slot_id)
    
    if for_update:
        query = query.with_for_update()  # Lock the row
    
    result = await db.exec(query)
    return result.first()
```

Then in `book_appointment`:

```python
# Lock the slot row
slot = await SlotService.get_slot_by_id(db, slot_id, for_update=True)
```

### **Priority 2: Add Database Constraint**

Add unique constraint to prevent double booking at database level:

```python
# Migration
ALTER TABLE slots 
ADD CONSTRAINT unique_booked_slot 
UNIQUE (doctor_id, start_ts) 
WHERE status IN ('booked', 'emergency');
```

### **Priority 3: Retry Logic**

Add retry mechanism for optimistic locking conflicts:

```python
max_retries = 3
for attempt in range(max_retries):
    try:
        return await book_appointment(db, appointment_data)
    except ConcurrentUpdateError:
        if attempt == max_retries - 1:
            raise
        await asyncio.sleep(0.1)  # Brief delay before retry
```

---

## Current Code Analysis

### **Strengths:**

✅ **Transaction Management**
- Proper use of `db.commit()` and `db.rollback()`
- All operations within single transaction
- Error handling with rollback

✅ **Status Validation**
- Checks slot status before booking
- Validates time constraints (1-week limit)
- Prevents booking past slots

✅ **Data Consistency**
- Appointment and slot updated together
- Foreign key relationships maintained
- No orphaned records

### **Weaknesses:**

⚠️ **Race Condition Risk**
- No row-level locking
- Check-then-act pattern
- Concurrent bookings possible

⚠️ **No Retry Logic**
- First-come-first-served
- No handling of transient conflicts
- User must retry manually

---

## Testing for Race Conditions

### **Test Scenario:**

```python
# Simulate two users booking same slot simultaneously
async def test_concurrent_booking():
    slot_id = 123
    
    # User A and User B both try to book
    task_a = book_appointment(db_a, slot_id)
    task_b = book_appointment(db_b, slot_id)
    
    results = await asyncio.gather(task_a, task_b, return_exceptions=True)
    
    # Only one should succeed
    successes = [r for r in results if r is not None]
    assert len(successes) == 1, "Both users booked same slot!"
```

**Expected Behavior:**
- ✅ With SELECT FOR UPDATE: One succeeds, one fails
- ⚠️ Without locking: Both might succeed (race condition)

---

## Summary

### **Current Atomicity:**

| Aspect | Status | Notes |
|--------|--------|-------|
| Transaction Atomicity | ✅ Yes | Uses commit/rollback |
| Data Consistency | ✅ Yes | All-or-nothing updates |
| Race Condition Protection | ⚠️ Partial | No row-level locking |
| Concurrent Booking Prevention | ⚠️ Partial | Relies on status check |

### **How It Works Now:**

1. **Transaction Wrapper**: All operations in try/except with rollback
2. **Status Check**: Verifies slot is free before booking
3. **Atomic Commit**: Appointment and slot updated together
4. **Error Handling**: Rollback on any failure

### **What Could Be Improved:**

1. **Add SELECT FOR UPDATE**: Lock rows during booking
2. **Add Database Constraints**: Unique constraint on booked slots
3. **Add Retry Logic**: Handle transient conflicts gracefully
4. **Add Version Numbers**: Optimistic locking support

---

## Code Locations

**Current Implementation:**
- `backend/services/appointment_service.py` - `book_appointment()` (lines 13-58)
- `backend/services/appointment_service.py` - `reschedule_appointment()` (lines 84-119)
- `backend/services/appointment_service.py` - `cancel_appointment()` (lines 122-144)

**Transaction Management:**
- Uses SQLModel's `AsyncSession` with `commit()` and `rollback()`
- All operations within single database transaction
- Automatic rollback on exceptions

---

## Best Practices Applied

✅ **ACID Properties:**
- **Atomicity**: Transaction commit/rollback
- **Consistency**: Foreign keys and constraints
- **Isolation**: Database transaction isolation
- **Durability**: Committed changes persist

✅ **Error Handling:**
- Try/except blocks
- Rollback on errors
- Proper exception propagation

⚠️ **Could Improve:**
- Add explicit locking
- Add conflict detection
- Add retry mechanisms

