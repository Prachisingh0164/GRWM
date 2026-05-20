import asyncio
import uuid
import json
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from typing import Optional
from agents import run_pipeline, continue_pipeline
import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="GRWM API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# In-memory session store
sessions: dict = {}


class GenerateRequest(BaseModel):
    github_username: str


class ContinueRequest(BaseModel):
    style: str
    description: Optional[str] = ""


@app.get("/")
async def root():
    return {"message": "GRWM API is running", "version": "1.0.0"}


@app.post("/api/generate")
async def start_generation(request: GenerateRequest):
    session_id = str(uuid.uuid4())
    sessions[session_id] = {
        "username": request.github_username,
        "status": "started",
        "detective_data": None,
        "cto_data": None,
        "readme": None,
    }
    logger.info(f"Session {session_id} created for user {request.github_username}")
    return {"session_id": session_id, "message": "Generation started"}


@app.get("/api/generate/{session_id}/stream")
async def stream_generation(session_id: str):
    if session_id not in sessions:
        raise HTTPException(status_code=404, detail="Session not found")

    session = sessions[session_id]

    async def event_generator():
        try:
            async for event in run_pipeline(session["username"], session_id, sessions):
                yield f"data: {json.dumps(event)}\n\n"
                await asyncio.sleep(0.01)
        except Exception as e:
            logger.error(f"Stream error for session {session_id}: {e}")
            yield f"data: {json.dumps({'event': 'error', 'message': str(e)})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@app.post("/api/generate/{session_id}/continue")
async def continue_generation(session_id: str, request: ContinueRequest):
    if session_id not in sessions:
        raise HTTPException(status_code=404, detail="Session not found")

    sessions[session_id]["style"] = request.style
    sessions[session_id]["description"] = request.description
    sessions[session_id]["status"] = "ghostwriting"

    return {"session_id": session_id, "message": "Continuing with Ghostwriter"}


@app.get("/api/generate/{session_id}/readme")
async def get_readme(session_id: str):
    if session_id not in sessions:
        raise HTTPException(status_code=404, detail="Session not found")

    session = sessions[session_id]

    async def readme_generator():
        try:
            async for event in continue_pipeline(session_id, sessions):
                yield f"data: {json.dumps(event)}\n\n"
                await asyncio.sleep(0.01)
        except Exception as e:
            logger.error(f"README stream error: {e}")
            yield f"data: {json.dumps({'event': 'error', 'message': str(e)})}\n\n"

    return StreamingResponse(
        readme_generator(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
        },
    )


@app.get("/api/session/{session_id}")
async def get_session(session_id: str):
    if session_id not in sessions:
        raise HTTPException(status_code=404, detail="Session not found")
    session = sessions[session_id].copy()
    return session
