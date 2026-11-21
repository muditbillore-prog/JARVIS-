from datetime import datetime, timezone
from typing import Literal

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from services.chat_service import generate_response

app = FastAPI(
    title="JARVIS API",
    description="Personal AI Assistant Backend",
    version="1.0.0"
)


class HistoryMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=20000)


class ChatRequest(BaseModel):
    message: str = Field(
        min_length=1,
        max_length=4000,
        description="Message sent by the user"
    )
    history: list[HistoryMessage] = Field(
        default_factory=list,
        max_length=60,
        description="Earlier messages of this conversation"
    )


app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root():
    return {
        "message": "JARVIS backend is running!",
        "system": "JARVIS",
        "version": "1.0.0"
    }


@app.get("/api/health")
async def health_check():
    return {
        "status": "online",
        "system": "JARVIS",
        "backend": "FastAPI",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }


@app.post("/api/chat")
async def chat(request: ChatRequest):
    history = [item.model_dump() for item in request.history]
    return await generate_response(request.message, history)