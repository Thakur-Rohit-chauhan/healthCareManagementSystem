# Scalability Guide

This document outlines scalability improvements for the Healthcare Appointment System.

## Current Scalability Issues

### 1. **No Pagination**
- All queries return complete datasets
- `get_all_patients()` returns all patients
- `get_patient_appointments()` returns all appointments
- `get_feedback_for_doctor()` returns all feedbacks
- **Impact**: Memory issues, slow responses with large datasets

### 2. **N+1 Query Problems**
- Fetching slots one-by-one in loops
- Fetching patient info for each appointment separately
- **Impact**: Database overload, slow response times

### 3. **No Caching**
- Doctor profiles fetched on every request
- Feedback data not cached
- **Impact**: Unnecessary database load

### 4. **No Rate Limiting**
- API endpoints unprotected
- **Impact**: Potential abuse, DDoS vulnerability

### 5. **Connection Pooling Not Optimized**
- Basic pool settings
- **Impact**: Connection exhaustion under load

### 6. **Frontend Performance**
- Loading all data at once
- No virtual scrolling
- **Impact**: Slow UI, poor user experience

---

## Scalability Improvements

### Priority 1: Database & Backend

#### 1.1 Add Pagination
```python
# Example: Paginated appointments
@router.get("/appointments")
async def get_patient_appointments(
    patient_id: int,
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db)
):
    offset = (page - 1) * page_size
    query = select(Appointment).where(
        Appointment.patient_id == patient_id
    ).order_by(Appointment.created_at.desc()).limit(page_size).offset(offset)
    # ...
```

#### 1.2 Optimize N+1 Queries
- Use JOIN queries instead of loops
- Batch fetch related data
- Use `selectinload()` for eager loading

#### 1.3 Add Database Indexes
```sql
-- Add indexes for common queries
CREATE INDEX idx_appointments_patient_created ON appointments(patient_id, created_at DESC);
CREATE INDEX idx_slots_doctor_status ON slots(doctor_id, status, start_ts);
CREATE INDEX idx_feedbacks_doctor_created ON feedbacks(doctor_id, created_at DESC);
```

#### 1.4 Improve Connection Pooling
```python
engine = create_async_engine(
    Config.DATABASE_URL,
    pool_size=20,           # Number of connections to maintain
    max_overflow=10,        # Additional connections when pool is exhausted
    pool_pre_ping=True,     # Verify connections before using
    pool_recycle=3600,      # Recycle connections after 1 hour
    echo=Config.ENVIRONMENT == "development"
)
```

### Priority 2: Caching

#### 2.1 Add Redis Caching
```python
# Cache doctor profiles (5 minutes)
# Cache feedbacks (10 minutes)
# Cache popular searches (1 minute)
```

#### 2.2 Response Caching Headers
```python
from fastapi_cache import FastAPICache
from fastapi_cache.backends.redis import RedisBackend
```

### Priority 3: API Optimization

#### 3.1 Add Rate Limiting
```python
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address

limiter = Limiter(key_func=get_remote_address)
app.state.limiter = limiter

@router.get("/doctors")
@limiter.limit("100/minute")
async def search_doctors(...):
    # ...
```

#### 3.2 Add Response Compression
```python
from fastapi.middleware.gzip import GZipMiddleware
app.add_middleware(GZipMiddleware, minimum_size=1000)
```

#### 3.3 Background Jobs
- Move email sending to background queue
- Use Celery or similar for async tasks

### Priority 4: Frontend Optimization

#### 4.1 Add Pagination UI
- Implement pagination controls
- Load data on demand

#### 4.2 Virtual Scrolling
- Use `react-window` for long lists
- Only render visible items

#### 4.3 Code Splitting
- Lazy load routes
- Split large components

#### 4.4 API Response Caching
- Cache API responses in frontend
- Use React Query or SWR

---

## Implementation Priority

1. **Immediate (Week 1)**
   - Add pagination to all list endpoints
   - Fix N+1 query problems
   - Add database indexes
   - Optimize connection pooling

2. **Short-term (Week 2-3)**
   - Add Redis caching
   - Implement rate limiting
   - Add response compression
   - Frontend pagination

3. **Medium-term (Month 2)**
   - Background job queue
   - CDN for static assets
   - Database read replicas
   - Monitoring and logging

4. **Long-term (Month 3+)**
   - Microservices architecture (if needed)
   - Load balancing
   - Auto-scaling
   - Advanced caching strategies

---

## Performance Targets

- **API Response Time**: < 200ms (p95)
- **Database Query Time**: < 50ms (p95)
- **Frontend Load Time**: < 2s
- **Concurrent Users**: 1000+ simultaneous
- **Database Connections**: Efficient pool usage

---

## Monitoring

- Add APM (Application Performance Monitoring)
- Database query logging
- Response time tracking
- Error rate monitoring
- Cache hit rate tracking

