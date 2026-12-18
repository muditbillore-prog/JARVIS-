"""Search saved chats by a word or phrase.

Everything runs locally. Nothing is sent to the AI and nothing is changed.
"""
import re
from typing import Callable

MARKER = "Chat search:"
MIN_QUERY = 2
MAX_QUERY = 100
MAX_RESULTS = 5
SNIPPET_AROUND = 60

PATTERNS = [
    re.compile(r"^/search\s+(.+)$", re.IGNORECASE),
    re.compile(
        r"^(?:search|find)\s+(?:in\s+)?(?:my\s+|the\s+)?(?:past\s+|old\s+)?"
        r"(?:chats?|conversations?|history)\s+(?:for|about)\s+(.+)$",
        re.IGNORECASE,
    ),
]


def parse_search_request(text: str) -> str | None:
    cleaned = re.sub(r"\s+", " ", text.strip()).strip(".!?").strip()
    for pattern in PATTERNS:
        match = pattern.match(cleaned)
        if match:
            query = match.group(1).strip().strip("\"'")
            if len(query) >= MIN_QUERY:
                return query[:MAX_QUERY]
    return None


def _snippet(content: str, query: str) -> str:
    flat = " ".join(content.split())
    position = flat.lower().find(query.lower())
    start = max(0, position - SNIPPET_AROUND)
    end = min(len(flat), position + len(query) + SNIPPET_AROUND)
    piece = flat[start:end]
    return ("..." if start > 0 else "") + piece + ("..." if end < len(flat) else "")


def search_chats(
    query: str,
    conversations: list[dict],
    get_messages: Callable[[str], list[dict]],
) -> str:
    needle = query.lower()
    results: list[str] = []

    for conversation in conversations:
        for message in get_messages(conversation["id"]):
            content = message.get("content", "")
            # Skip earlier searches and their answers so they do not match again.
            if content.startswith(MARKER) or parse_search_request(content):
                continue
            if needle not in content.lower():
                continue
            who = "You" if message.get("role") == "user" else "JARVIS"
            results.append(
                f"{len(results) + 1}. {conversation['title']} ({who}): "
                f"{_snippet(content, query)}"
            )
            break  # one match per chat is enough
        if len(results) == MAX_RESULTS:
            break

    if not results:
        return f'{MARKER} nothing found for "{query}".'
    word = "chat" if len(results) == 1 else "chats"
    return f'{MARKER} found "{query}" in {len(results)} {word}:\n' + "\n".join(results)