#!/usr/bin/env python3
"""
Quick script to check if there are any feedbacks in the database
and which doctors have feedback.
"""
import asyncio
import sys
import os

# Add backend to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'backend'))

from sqlmodel import select, func
from backend.db.main import engine
from backend.models.feedback import Feedback
from backend.models.doctor import Doctor

async def check_feedbacks():
    """Check for feedbacks in the database"""
    from sqlmodel.ext.asyncio.session import AsyncSession
    
    async with AsyncSession(engine) as session:
        # Get all feedbacks
        feedback_query = select(Feedback)
        result = await session.exec(feedback_query)
        feedbacks = list(result.all())
        
        if not feedbacks:
            print("❌ No feedbacks found in the database.")
            return
        
        print(f"✅ Found {len(feedbacks)} feedback(s) in the database.\n")
        
        # Group by doctor_id
        doctor_feedbacks = {}
        for feedback in feedbacks:
            doctor_id = feedback.doctor_id
            if doctor_id not in doctor_feedbacks:
                doctor_feedbacks[doctor_id] = []
            doctor_feedbacks[doctor_id].append(feedback)
        
        # Get doctor names
        print("📋 Doctors with feedback:")
        print("-" * 50)
        for doctor_id, fb_list in doctor_feedbacks.items():
            doctor = await session.get(Doctor, doctor_id)
            doctor_name = doctor.name if doctor else f"Doctor ID {doctor_id} (not found)"
            print(f"\n👨‍⚕️ Doctor ID: {doctor_id}")
            print(f"   Name: {doctor_name}")
            print(f"   Number of reviews: {len(fb_list)}")
            print(f"   Ratings: {[f.rating for f in fb_list]}")
        
        print("\n" + "=" * 50)
        print(f"📊 Summary: {len(doctor_feedbacks)} doctor(s) have feedback")
        print(f"   Doctor IDs: {', '.join(map(str, sorted(doctor_feedbacks.keys())))}")

if __name__ == "__main__":
    try:
        asyncio.run(check_feedbacks())
    except Exception as e:
        print(f"❌ Error: {e}")
        import traceback
        traceback.print_exc()

