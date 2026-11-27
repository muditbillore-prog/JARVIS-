from datetime import datetime, timezone
from typing import Literal

from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

import database
from services.chat_service import generate_response
from services.git_service import get_git_status

app = FastAPI(
    title="JARVIS API",
    description="Personal AI Assistant Backend",
    version="1.0.0"
)

# Create the database tables if they do not exist yet.
database.init_db()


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
        description="Earlier messages (used only when no conversation_id is sent)"
    )
    conversation_id: str | None = Field(
        default=None,
        max_length=64,
        description="If given, history is loaded from and saved to the database"
    )


class ConversationCreate(BaseModel):
    title: str = Field(default="New conversation", min_length=1, max_length=100)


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


@app.get("/api/conversations")
async def get_conversations():
    return database.list_conversations()


@app.post("/api/conversations", status_code=201)
async def new_conversation(request: ConversationCreate):
    return database.create_conversation(request.title)


@app.get("/api/conversations/{conversation_id}/messages")
async def conversation_messages(conversation_id: str):
    if not database.conversation_exists(conversation_id):
        raise HTTPException(status_code=404, detail="Conversation not found.")
    return database.get_messages(conversation_id)


@app.delete("/api/conversations/{conversation_id}", status_code=204)
async def remove_conversation(conversation_id: str):
    if not database.conversation_exists(conversation_id):
        raise HTTPException(status_code=404, detail="Conversation not found.")
    database.delete_conversation(conversation_id)
    return Response(status_code=204)
async def answer(message: str, history: list[dict]) -> dict:
    """Handle the built-in /git command, otherwise ask the AI."""
    if message.strip().lower() == "/git":
        return {
            "reply": get_git_status(),
            "provider": "git",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    return await generate_response(message, history)

@app.post("/api/chat")
async def chat(request: ChatRequest):
    # Old behaviour: no conversation_id, history comes from the request.
    if request.conversation_id is None:
        history = [item.model_dump() for item in request.history]
        return await answer(request.message, history)

    # New behaviour: history comes from the database and is saved there.
    if not database.conversation_exists(request.conversation_id):
        raise HTTPException(status_code=404, detail="Conversation not found.")

    history = database.get_messages(request.conversation_id)
    result = await answer(request.message, history)

    database.add_message(request.conversation_id, "user", request.message.strip())
    database.add_message(request.conversation_id, "assistant", result["reply"])
    return result