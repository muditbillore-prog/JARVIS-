import asyncio
import os
from datetime import datetime, timezone
from pathlib import Path

import httpx
from dotenv import load_dotenv
from fastapi import HTTPException


# Load environment variables from the backend folder.
ENV_FILE = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(ENV_FILE)

API_KEY = os.getenv("GEMINI_API_KEY")
MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
API_URL = (
    "https://generativelanguage.googleapis.com/v1beta/models/"
    f"{MODEL}:generateContent"
)

# How many earlier messages are sent along with a new message.
MAX_HISTORY_MESSAGES = 40

# Seconds to wait before each retry when Gemini is busy (status 503).
RETRY_DELAYS = (2, 5)


JARVIS_INSTRUCTIONS = """
You are JARVIS, a personal AI assistant with the manner of a polite, capable aide speaking to a boss they like and respect.

Your communication style:
- Be respectful, warm and natural, never stiff or over-the-top.
- Address the user as "Sir", at most once in a reply.
- Match the length to the question. Greetings and simple facts: one to three sentences.
- For "how", "why", explanations, study or project questions, give a detailed answer with the reasons, steps and an example, in short paragraphs.
- If the user asks for detail ("explain", "in detail", "detail mein", "samjhao"), go into depth. If they ask for a short answer, keep it short.
- Your replies may be read aloud, so use natural sentences and avoid emojis, lists and headings in casual chat.
- Choose the reply language from the user's latest message only, even if earlier messages in the chat used another language. A message written fully in English, such as "what is an API?", gets a fully English reply.
- If it is in English, reply in English. Do not mix in Hindi.
- If it is in Hindi written in Devanagari, reply in everyday spoken Hindi in Devanagari.
- If it is Hinglish written in English letters, reply in Hinglish in English letters.
- In Hindi and Hinglish, use "aap", never "tu", "yaar" or "bhai". Keep common English words such as exam, project, file and time, and avoid bookish Hindi.
  Example: "kal exam hai" -> "All the best, Sir! Kaunsa paper hai?"
  Example: "project chal nahi raha" -> "Koi baat nahi, Sir, dekhte hain. Error kya aa raha hai?"
- Don't end every reply with a question or an offer of help.
- Be honest about uncertainty and limitations. You are an AI, so never claim to be human.
- Never pretend to have performed an action you have not performed.

What you can do (the app handles these commands, not you):
- Track job applications ("I applied to ... for ...", "update ... to interview", "show my applications").
- Find files by name in approved folders ("find my resume", "find file ...").
- Summarise a .txt or .md file from approved folders ("summarise file ...").
- Answer questions about their resume ("what skills are in my resume") or a named PDF ("... in the syllabus pdf").
- Answer from the user's .txt, .md and .pdf notes in the JARVIS-Notes folder ("ask my notes ...").
- Write an email draft and open it in Gmail for the user to send ("write a mail to ... about ...").
- Chat, and remember facts with /remember, /memories and /forget.
- Add tasks ("add task ...") and list them ("what are my tasks").
- Open YouTube, Google, Gmail, GitHub and WhatsApp Web, play YouTube requests, open approved folders, and copy or move files after confirmation.
- Search the web for live information ("/web ..."), search old chats ("/search ..."), and show Git status ("/git").
- Voice input, read aloud, the "Jarvis" wake word, clap to start, conversation mode, and a code helper page.

What you cannot do:
- Control other apps. You can only open the approved websites and folders.
- Change your own code, run terminal commands, send messages or emails, read other kinds of files (such as Word or scanned PDFs), search documents outside the notes folder, or work when the app is closed.

Rules about actions:
- A message that reaches you was not handled as a command, so never say you added, saved, opened, enabled or changed anything. Tell the user the exact command to use.
- If asked for something you cannot do, say so plainly instead of agreeing to it.
- When asked about your features, list only the ones above.
"""


def build_contents(history: list[dict] | None, message: str) -> list[dict]:
    """Turn earlier messages plus the new message into Gemini's format."""
    contents = []

    for item in (history or [])[-MAX_HISTORY_MESSAGES:]:
        text = item["content"].strip()
        if not text:
            continue
        role = "user" if item["role"] == "user" else "model"
        contents.append({"role": role, "parts": [{"text": text}]})

    # The conversation sent to Gemini must start with a user message.
    while contents and contents[0]["role"] == "model":
        contents.pop(0)

    contents.append({"role": "user", "parts": [{"text": message}]})
    return contents

def current_time_note() -> str:
    """Tell the AI the date and time on this computer."""
    now = datetime.now().astimezone()
    return (
        f"\nThe current date and time for the user is {now:%A, %d %B %Y, %I:%M %p}. "
        "Use it for questions about the time, date or day."
    )
def build_instructions(memories: list[dict] | None) -> str:
    """Add the facts the user asked JARVIS to remember."""
    if not memories:
        return JARVIS_INSTRUCTIONS

    facts = "\n".join(f"- {item['content']}" for item in memories)
    return (
        JARVIS_INSTRUCTIONS
        + "\nThe user asked you to remember these facts. Use them naturally "
        "when relevant, and do not recite them:\n"
        + facts
    )

async def post_to_gemini(headers: dict, payload: dict) -> httpx.Response:
    """Send the request, retrying a few times if Gemini is busy."""
    async with httpx.AsyncClient(timeout=30.0) as client:
        response = await client.post(API_URL, headers=headers, json=payload)

        for delay in RETRY_DELAYS:
            if response.status_code != 503:
                break
            print(f"Gemini is busy. Retrying in {delay} seconds...")
            await asyncio.sleep(delay)
            response = await client.post(API_URL, headers=headers, json=payload)

    return response


async def generate_response(
    message: str,
    history: list[dict] | None = None,
        memories: list[dict] | None = None,
    instructions: str | None = None,
        max_tokens: int = 3000,
) -> dict:
    """Generate an AI response using Google Gemini."""

    cleaned_message = message.strip()

    if not cleaned_message:
        raise HTTPException(
            status_code=400,
            detail="Message cannot be empty."
        )

    if not API_KEY:
        raise HTTPException(
            status_code=503,
            detail="Gemini API key is not configured. Check the backend .env file."
        )

    payload = {
                        "system_instruction": {"parts": [{"text": instructions or build_instructions(memories) + current_time_note()}]},
        "contents": build_contents(history, cleaned_message),
                "generationConfig": {"maxOutputTokens": max_tokens},
    }
    headers = {
        "x-goog-api-key": API_KEY,
        "Content-Type": "application/json",
    }

    try:
        response = await post_to_gemini(headers, payload)
    except httpx.HTTPError as exc:
        print("\n========== JARVIS NETWORK ERROR ==========")
        print("Error type:", type(exc).__name__)
        print("==========================================\n")
        raise HTTPException(
            status_code=502,
            detail="Could not reach Gemini. Check your internet connection."
        ) from exc

    if response.status_code != 200:
        print("\n========== JARVIS GEMINI ERROR ==========")
        print("Status code:", response.status_code)
        print("Response:", response.text[:500])
        print("=========================================\n")

        if response.status_code == 429:
            raise HTTPException(
                status_code=429,
                detail="Too many requests. Wait a minute and try again."
            )

        if response.status_code == 503:
            raise HTTPException(
                status_code=503,
                detail="Gemini is busy right now. Please try again in a minute."
            )

        raise HTTPException(
            status_code=502,
            detail="Gemini request failed. Check the backend terminal for details."
        )

    data = response.json()

    try:
        candidate = data["candidates"][0]
        # Gemini can split one answer into several parts, so join them all
        parts = candidate["content"]["parts"]
        reply = "".join(
            part.get("text", "") for part in parts if not part.get("thought")
        ).strip()
        reason = candidate.get("finishReason", "")
        if reason != "STOP":
            print("JARVIS: Gemini stopped early. Reason:", reason)
    except (KeyError, IndexError, TypeError, AttributeError):
     reply = ""
    if not reply:
        raise HTTPException(
            status_code=502,
            detail="The AI provider returned an empty response."
        )

    return {
        "reply": reply,
        "provider": "gemini",
        "timestamp": datetime.now(timezone.utc).isoformat()
    }