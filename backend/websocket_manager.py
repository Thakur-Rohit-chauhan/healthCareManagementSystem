from typing import Dict, Set
from fastapi import WebSocket
import json
from datetime import datetime


class WebSocketManager:
    """Manages WebSocket connections and broadcasts slot updates"""
    
    def __init__(self):
        self.active_connections: Dict[str, Set[WebSocket]] = {}
    
    async def connect(self, websocket: WebSocket, channel: str = "slots"):
        """Connect a client to a channel"""
        await websocket.accept()
        if channel not in self.active_connections:
            self.active_connections[channel] = set()
        self.active_connections[channel].add(websocket)
    
    def disconnect(self, websocket: WebSocket, channel: str = "slots"):
        """Disconnect a client from a channel"""
        if channel in self.active_connections:
            self.active_connections[channel].discard(websocket)
            if not self.active_connections[channel]:
                del self.active_connections[channel]
    
    async def broadcast_slot_update(
        self,
        slot_id: int,
        doctor_id: int,
        status: str,
        start_ts: datetime,
        channel: str = "slots"
    ):
        """Broadcast slot update to all connected clients"""
        message = {
            "type": "slot_updated",
            "slot_id": slot_id,
            "doctor_id": doctor_id,
            "status": status,
            "start_ts": start_ts.isoformat() if isinstance(start_ts, datetime) else start_ts
        }
        
        if channel in self.active_connections:
            disconnected = set()
            for connection in self.active_connections[channel]:
                try:
                    await connection.send_json(message)
                except Exception:
                    disconnected.add(connection)
            
            # Clean up disconnected clients
            for conn in disconnected:
                self.disconnect(conn, channel)


# Global WebSocket manager instance
websocket_manager = WebSocketManager()

