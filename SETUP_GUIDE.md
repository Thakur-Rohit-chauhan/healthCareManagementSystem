# Setup Guide - Resolving "ModuleNotFoundError: No module named 'backend'"

## Why This Error Occurs

The `ModuleNotFoundError: No module named 'backend'` happens because Python can't find the `backend` module when scripts are run from the wrong directory or without the project root in the Python path.

## Solutions

### Solution 1: Always Run from Project Root (Recommended)

Run commands from the **project root** directory (`/Users/rohitchauhan/Desktop/antzai_hackathon`), not from the `backend` directory:

```bash
# ✅ Correct - from project root
cd /Users/rohitchauhan/Desktop/antzai_hackathon
uvicorn backend.main:app --reload

# ❌ Wrong - from backend directory
cd backend
uvicorn main:app --reload  # This will fail!
```

### Solution 2: Use PYTHONPATH Environment Variable

Set the `PYTHONPATH` to include the project root:

```bash
# From backend directory
cd backend
export PYTHONPATH=..:$PYTHONPATH
uvicorn main:app --reload
```

Or in one line:
```bash
cd backend
PYTHONPATH=.. uvicorn main:app --reload
```

### Solution 3: Use the Helper Script

Use the `run.py` script in the backend directory:

```bash
cd backend
python run.py
```

### Solution 4: Install as Package (Advanced)

Install the project in development mode:

```bash
# From project root
pip install -e .
```

Then you can import `backend` from anywhere.

## Commands Reference

### Running the Server

**From project root:**
```bash
uvicorn backend.main:app --reload --port 8000
```

**From backend directory (with PYTHONPATH):**
```bash
PYTHONPATH=.. uvicorn main:app --reload --port 8000
```

### Running Migrations

**From backend directory:**
```bash
cd backend
alembic upgrade head
```

### Running Seed Script

**From backend directory:**
```bash
cd backend
python seed_data.py
```

## Quick Fix Checklist

- [ ] Make sure you're in the correct directory
- [ ] Check that `.env` file exists in project root
- [ ] Verify `DATABASE_URL` is set in `.env`
- [ ] Use `PYTHONPATH=..` when running from `backend` directory
- [ ] Or run from project root with `backend.` prefix

## Common Mistakes

1. **Running from wrong directory:**
   ```bash
   # ❌ Wrong
   cd backend
   uvicorn main:app
   
   # ✅ Correct
   cd /path/to/antzai_hackathon
   uvicorn backend.main:app
   ```

2. **Not setting PYTHONPATH:**
   ```bash
   # ❌ Wrong
   cd backend
   python seed_data.py
   
   # ✅ Correct (seed_data.py handles this internally)
   cd backend
   python seed_data.py
   ```

3. **Missing project root in path:**
   ```bash
   # ❌ Wrong
   python -m backend.main
   
   # ✅ Correct
   PYTHONPATH=. python -m backend.main
   ```

