"""Suggest facts worth remembering from a conversation.

Nothing is saved here. The user approves each suggestion in the app.
"""

MAX_MESSAGES = 20
MAX_SUGGESTIONS = 5
MAX_LENGTH = 200

INSTRUCTIONS = (
    "You pick facts about the user that are worth remembering for future chats. "
    "Reply with at most 5 lines. Each line is one short fact starting with a dash, "
    "written in the third person, for example: - Studies B.Tech Computer Science. "
    "Only use things the user said about themselves, their projects or their "
    "preferences. Skip passwords, API keys, phone numbers, addresses, health, "
    "money and anything private. Skip facts that are already saved. "
    "If nothing is worth saving, reply with exactly: NONE"
)


def build_prompt(messages: list[dict], saved: list[str]) -> str:
    """Build the prompt from the user's recent messages only."""
    user_lines = [
        m["content"].strip()
        for m in messages
        if m.get("role") == "user" and m.get("content", "").strip()
    ][-MAX_MESSAGES:]

    saved_text = "\n".join(f"- {item}" for item in saved) or "(nothing yet)"
    chat_text = "\n".join(f"- {line[:500]}" for line in user_lines)
    return (
        f"Already saved facts:\n{saved_text}\n\n"
        f"What the user said in this chat:\n{chat_text}\n\n"
        "Which new facts are worth remembering?"
    )


def parse_suggestions(reply: str, saved: list[str]) -> list[str]:
    """Turn the AI reply into a clean list of new, short suggestions."""
    known = {item.strip().lower() for item in saved}
    suggestions: list[str] = []

    for line in reply.splitlines():
        fact = line.strip().lstrip("-*\u2022").strip()
        # Remove numbering such as "1." or "2)".
        if len(fact) > 2 and fact[0].isdigit() and fact[1] in ".)":
            fact = fact[2:].strip()
        if not fact or fact.upper() == "NONE":
            continue
        if len(fact) > MAX_LENGTH:
            continue
        if fact.lower() in known:
            continue
        known.add(fact.lower())
        suggestions.append(fact)
        if len(suggestions) == MAX_SUGGESTIONS:
            break

    return suggestions