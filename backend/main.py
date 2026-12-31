import os
from datetime import datetime, timezone
from typing import Literal

from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

import database
from services.chat_service import generate_response
from services import chat_service
from services.git_service import get_git_status
from services.actions import ALLOWED_SITES, clean_name, open_site, site_request
from services.memory_phrases import extract_memory_request
from services.media import play_on_youtube
from services.task_phrases import extract_task_request
from services.task_questions import describe_tasks, is_task_question
from services.chat_search import parse_search_request, search_chats
from services.folders import open_folder_request
from services.web_search import build_web_prompt, follow_up_query, search_web, web_query
from services.file_ops import handle_file_request
from services.code_helper import CODE_INSTRUCTIONS, build_code_prompt
from services.memory_suggestions import INSTRUCTIONS as SUGGEST_INSTRUCTIONS
from services.memory_suggestions import build_prompt as build_suggestion_prompt
from services.file_search import find_files_request
from services.file_summary import SUMMARY_INSTRUCTIONS, summary_request
from services.notes_rag import NOTES_INSTRUCTIONS, notes_request
from services.doc_question import DOC_INSTRUCTIONS, document_request
from services.job_tracker import job_request
from services.email_draft import (
    EMAIL_INSTRUCTIONS,
    build_email_prompt,
    is_email_request,
    open_email_draft,
)
from services.memory_suggestions import parse_suggestions

app = FastAPI(
    title="JARVIS API",
    description="Personal AI Assistant Backend",
    version="2.1.0"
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
        "version": "2.1.0"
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


MAX_MEMORIES = 100
MAX_MEMORY_LENGTH = 500


def local_reply(text: str, provider: str) -> dict:
    return {
        "reply": text,
        "provider": provider,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


def handle_memory_command(command: str, argument: str) -> dict:
    """Handle /remember, /memories and /forget. These never call the AI."""
    if command == "/memories":
        memories = database.list_memories()
        if not memories:
            return local_reply(
                "I have nothing saved yet. Use /remember followed by a fact.", "memory"
            )
        lines = [f"{item['id']}. {item['content']}" for item in memories]
        return local_reply(
            "Saved memories:\n" + "\n".join(lines)
            + "\n\nUse /forget and a number to delete one.",
            "memory",
        )

    if command == "/remember":
        if not argument:
            return local_reply(
                "Tell me what to remember, for example: /remember my name is Mudit",
                "memory",
            )
        if len(argument) > MAX_MEMORY_LENGTH:
            return local_reply(
                f"That is too long. Keep it under {MAX_MEMORY_LENGTH} characters.",
                "memory",
            )
        if len(database.list_memories()) >= MAX_MEMORIES:
            return local_reply(
                "My memory is full. Delete something with /forget first.", "memory"
            )
        database.add_memory(argument)
        return local_reply("Got it, I will remember that.", "memory")

    # /forget
    if not argument.isdigit() or not database.delete_memory(int(argument)):
        return local_reply(
            "I could not find that number. Use /memories to see the list.", "memory"
        )
    return local_reply("Done, I forgot that.", "memory")


async def answer(message: str, history: list[dict]) -> dict:
    """Handle the built-in commands, otherwise ask the AI."""
    text = message.strip()
    command, _, argument = text.partition(" ")
    command = command.lower()
    argument = argument.strip()

    if text.lower() == "/git":
        return {
            "reply": get_git_status(),
            "provider": "git",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }

    if command == "/open":
        return local_reply(open_site(argument), "action")

    site = site_request(text)
    if site:
        return local_reply(open_site(site), "action")

    file_message = handle_file_request(text)
    if file_message:
        return local_reply(file_message, "action")

    folder_message = open_folder_request(text)
    if folder_message:
        return local_reply(folder_message, "action")

    found_message = find_files_request(text)
    if found_message:
        return local_reply(found_message, "action")

    job_message = job_request(text)
    if job_message:
        return local_reply(job_message, "jobs")

    notes = notes_request(text)
    if notes:
        if "reply" in notes:
            return local_reply(notes["reply"], "notes")
        result = await generate_response(
            notes["prompt"], None, None, instructions=NOTES_INSTRUCTIONS, max_tokens=1000
        )
        sources = ", ".join(notes["sources"])
        return local_reply(f"{result['reply']}\n\nFrom your notes: {sources}", "notes")

    document = document_request(text)
    if document:
        if "reply" in document:
            return local_reply(document["reply"], "document")
        result = await generate_response(
            document["prompt"], None, None, instructions=DOC_INSTRUCTIONS, max_tokens=1000
        )
        return local_reply(f"{result['reply']}\n\nFrom: {document['name']}", "document")

    summary = summary_request(text)
    if summary:
        if "reply" in summary:
            return local_reply(summary["reply"], "action")
        result = await generate_response(
            summary["prompt"], None, None, instructions=SUMMARY_INSTRUCTIONS, max_tokens=800
        )
        return local_reply(f"Summary of {summary['name']}:\n{result['reply']}", "summary")

    if is_email_request(text):
        result = await generate_response(
            build_email_prompt(text, database.list_memories()),
            None,
            None,
            instructions=EMAIL_INSTRUCTIONS,
            max_tokens=1000,
        )
        return local_reply(open_email_draft(text, result["reply"]), "email")

    search_query = parse_search_request(text)
    if search_query:
        return local_reply(
            search_chats(search_query, database.list_conversations(), database.get_messages),
            "search",
        )

    if is_task_question(text):
        return local_reply(describe_tasks(database.list_tasks()), "tasks")

    task_title = extract_task_request(text)
    if task_title:
        if len(task_title) > 200:
            return local_reply("That task is too long. Keep it under 200 characters.", "tasks")
        database.add_task(task_title)
        return local_reply(f"Added to your tasks: {task_title}", "tasks")

    play_message = play_on_youtube(text)
    if play_message:
        return local_reply(play_message, "action")

    fact = extract_memory_request(text)
    if fact:
        return handle_memory_command("/remember", fact)

    if command in ("/remember", "/memories", "/forget"):
        return handle_memory_command(command, argument)

    query = web_query(text)
    if query is None:
        query = follow_up_query(text, history)
        if query:
            message = query
    if query:
        results = await search_web(query)
        if results is None:
            return local_reply("I could not search the web just now, Sir.", "web")
        message = build_web_prompt(message, results)

    return await generate_response(message, history, database.list_memories())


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


class TaskCreate(BaseModel):
    title: str = Field(min_length=1, max_length=200)


class TaskUpdate(BaseModel):
    done: bool


@app.get("/api/tasks")
async def get_tasks():
    return database.list_tasks()


@app.post("/api/tasks", status_code=201)
async def new_task(request: TaskCreate):
    title = request.title.strip()
    if not title:
        raise HTTPException(status_code=422, detail="Task title is empty.")
    return database.add_task(title)


@app.patch("/api/tasks/{task_id}", status_code=204)
async def update_task(task_id: int, request: TaskUpdate):
    if not database.set_task_done(task_id, request.done):
        raise HTTPException(status_code=404, detail="Task not found.")
    return Response(status_code=204)


@app.delete("/api/tasks/{task_id}", status_code=204)
async def remove_task(task_id: int):
    if not database.delete_task(task_id):
        raise HTTPException(status_code=404, detail="Task not found.")
    return Response(status_code=204)


@app.get("/api/git")
async def git_status():
    return {"status": get_git_status()}


@app.get("/api/memories")
async def get_memories():
    return database.list_memories()


@app.delete("/api/memories/{memory_id}", status_code=204)
async def remove_memory(memory_id: int):
    if not database.delete_memory(memory_id):
        raise HTTPException(status_code=404, detail="Memory not found.")
    return Response(status_code=204)


class CodeRequest(BaseModel):
    mode: Literal["explain", "bugs", "improve"]
    code: str = Field(min_length=1, max_length=8000)


@app.post("/api/code-help")
async def code_help(request: CodeRequest):
    if not request.code.strip():
        raise HTTPException(status_code=422, detail="Paste some code first.")
    return await generate_response(
        build_code_prompt(request.mode, request.code),
        None,
        None,
        instructions=CODE_INSTRUCTIONS,
        max_tokens=2000,
    )


class MemoryCreate(BaseModel):
    content: str = Field(min_length=1, max_length=MAX_MEMORY_LENGTH)


@app.post("/api/memories", status_code=201)
async def new_memory(request: MemoryCreate):
    content = request.content.strip()
    if not content:
        raise HTTPException(status_code=422, detail="Memory is empty.")
    if len(database.list_memories()) >= MAX_MEMORIES:
        raise HTTPException(status_code=409, detail="Memory is full. Delete something first.")
    return database.add_memory(content)


class SuggestionRequest(BaseModel):
    conversation_id: str = Field(min_length=1, max_length=64)


@app.post("/api/memory-suggestions")
async def memory_suggestions(request: SuggestionRequest):
    """Suggest facts to remember. Nothing is saved until the user approves."""
    if not database.conversation_exists(request.conversation_id):
        raise HTTPException(status_code=404, detail="Conversation not found.")

    messages = database.get_messages(request.conversation_id)
    saved = [item["content"] for item in database.list_memories()]
    result = await generate_response(
        build_suggestion_prompt(messages, saved),
        None,
        None,
        instructions=SUGGEST_INSTRUCTIONS,
        max_tokens=300,
    )
    return {"suggestions": parse_suggestions(result.get("reply", ""), saved)}


@app.get("/api/models")
async def model_info():
    # Only report whether keys exist. Never send the keys themselves.
    return {
        "provider": "Google Gemini",
        "model": chat_service.MODEL,
        "gemini_key_set": bool(chat_service.API_KEY),
        "youtube_key_set": bool(os.getenv("YOUTUBE_API_KEY", "").strip()),
    }


@app.get("/api/activity")
async def activity():
    items = (
        [{"type": "chat", "text": c["title"], "time": c["created_at"]}
         for c in database.list_conversations()]
        + [{"type": "task", "text": t["title"], "time": t["created_at"]}
           for t in database.list_tasks()]
        + [{"type": "memory", "text": m["content"], "time": m["created_at"]}
           for m in database.list_memories()]
    )
    items.sort(key=lambda item: item["time"], reverse=True)
    return items[:30]


@app.delete("/api/conversations", status_code=204)
async def remove_all_conversations():
    database.delete_all_conversations()
    return Response(status_code=204)