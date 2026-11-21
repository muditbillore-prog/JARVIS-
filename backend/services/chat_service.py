
import os
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
from fastapi import HTTPException
from openai import AsyncOpenAI, OpenAIError


# Load environment variables from the backend folder.
ENV_FILE = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(ENV_FILE)

API_KEY = os.getenv("OPENAI_API_KEY")
MODEL = os.getenv("OPENAI_MODEL", "gpt-4.1-mini")

# Initialize OpenAI client.
client = AsyncOpenAI(api_key=API_KEY) if API_KEY else None


JARVIS_INSTRUCTIONS = """
You are JARVIS, a personal AI assistant.

Your communication style:
- Be intelligent, clear, practical, and conversational.
- Understand English, Hindi, and Hinglish.
- Reply in the language and style the user uses.
- Avoid unnecessarily lengthy explanations.
- Be honest about uncertainty and limitations.
- Never pretend to have performed an action you have not performed.
"""


async def generate_response(message: str) -> dict:
    """Generate an AI response using OpenAI."""

    cleaned_message = message.strip()

    if not cleaned_message:
        raise HTTPException(
            status_code=400,
            detail="Message cannot be empty."
        )

    if client is None:
        raise HTTPException(
            status_code=503,
            detail="OpenAI API key is not configured. Check the backend .env file."
        )

    try:
        response = await client.responses.create(
            model=MODEL,
            instructions=JARVIS_INSTRUCTIONS,
            input=cleaned_message,
            max_output_tokens=500
        )

        reply = response.output_text.strip()

        if not reply:
            raise HTTPException(
                status_code=502,
                detail="The AI provider returned an empty response."
            )

        return {
            "reply": reply,
            "provider": "openai",
            "timestamp": datetime.now(timezone.utc).isoformat()
        }

    except HTTPException:
        raise

    except OpenAIError as exc:
        print("\n========== JARVIS OPENAI ERROR ==========")
        print("Error type:", type(exc).__name__)
        print("Status code:", getattr(exc, "status_code", "N/A"))
        print("Error code:", getattr(exc, "code", "N/A"))
        print("Error message:", str(exc))
        print("Request ID:", getattr(exc, "request_id", "N/A"))
        print("=========================================\n")

        raise HTTPException(
            status_code=502,
            detail="OpenAI request failed. Check the backend terminal for diagnostic details."
        ) from exc
