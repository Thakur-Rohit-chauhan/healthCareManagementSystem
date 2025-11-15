from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from backend.websocket_manager import websocket_manager

router = APIRouter(tags=["websocket"])


@router.websocket("/ws/slots")
async def websocket_slots(websocket: WebSocket):
    """WebSocket endpoint for real-time slot updates"""
    await websocket_manager.connect(websocket, channel="slots")
    try:
        while True:
            # Keep connection alive and listen for any client messages
            data = await websocket.receive_text()
            # Echo back or handle client messages if needed
            await websocket.send_json({"type": "ack", "message": "received"})
    except WebSocketDisconnect:
        websocket_manager.disconnect(websocket, channel="slots")

