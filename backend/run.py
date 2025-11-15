#!/usr/bin/env python3
"""
Helper script to run the FastAPI application.
This ensures the project root is in the Python path.
"""
import os
import sys

# Add project root to Python path
project_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, project_root)

if __name__ == "__main__":
    import uvicorn
    from backend.config import Config
    
    uvicorn.run(
        "backend.main:app",
        host="0.0.0.0",
        port=Config.PORT,
        reload=True
    )

