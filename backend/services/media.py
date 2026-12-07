"""Play-on-YouTube helper.

Opens a YouTube video or search for what the user asked. The AI model is never
involved: fixed patterns match the words, and only youtube.com pages are opened.
If YOUTUBE_API_KEY is set, the first matching video is opened directly.
"""

import os
import re
import webbrowser
from urllib.parse import quote_plus

import httpx

MAX_QUERY_LENGTH = 100
SEARCH_URL = "https://www.youtube.com/results?search_query="
WATCH_URL = "https://www.youtube.com/watch?v="
API_URL = "https://www.googleapis.com/youtube/v3/search"

# Hindi words written as unicode escapes: YouTube, "on", "play"
YOUTUBE_HI = r"\u092f\u0942\u091f\u094d\u092f\u0942\u092c"
ON_HI = r"(?:\u092a\u0930|\u092a\u0947)"
PLAY_HI = r"(?:\u091a\u0932\u093e\u0913|\u092c\u091c\u093e\u0913|\u0932\u0917\u093e\u0913)"

PREFIX = r"^(?:hey\s+)?(?:jarvis\s+)?(?:please\s+)?(?:(?:can|could)\s+you\s+)?(?:please\s+)?"
YT = r"you\s?tube"
PLAY_KARO = r"(?:chalao|bajao|play\s+karo|laga\s*do|lagao|search\s+karo)"

_PATTERNS = [
    re.compile(PREFIX + r"open\s+" + YT + r"\s+(?:(?:and|then)\s+)?(?:play|search(?:\s+for)?)\s+(.+)$", re.IGNORECASE),
    re.compile(PREFIX + r"(?:play|search(?:\s+for)?)\s+(.+?)\s+(?:on|in)\s+" + YT + r"$", re.IGNORECASE),
    re.compile(PREFIX + YT + r"\s+(?:par|pe)\s+(.+?)\s+" + PLAY_KARO + r"$", re.IGNORECASE),
    re.compile(PREFIX + r"(.+?)\s+" + YT + r"\s+(?:par|pe)\s+" + PLAY_KARO + r"$", re.IGNORECASE),
    re.compile("^" + YOUTUBE_HI + r"\s+" + ON_HI + r"\s+(.+?)\s+" + PLAY_HI + "$"),
]

_TRAILING = re.compile(r"\s+and\s+(?:play|open|click)\b", re.IGNORECASE)
_POLITE_END = re.compile(r"\s+(?:please|now)$", re.IGNORECASE)


def _normalize(text: str) -> str:
    text = text.replace("&", " and ")
    text = re.sub(r"[,;:]", " ", text)
    text = re.sub(r"\s+", " ", text)
    return text.strip().strip(" .,!?\u0964")


def extract_youtube_query(text: str) -> str | None:
    """Return the search words if the text asks to play something on YouTube."""
    cleaned = _normalize(text)
    cleaned = _POLITE_END.sub("", cleaned)
    for pattern in _PATTERNS:
        match = pattern.match(cleaned)
        if match:
            query = match.group(1).strip(" .,!?\u0964")
            query = _TRAILING.split(query, maxsplit=1)[0].strip(" .,!?\u0964")
            query = _POLITE_END.sub("", query).strip()
            if query and len(query) <= MAX_QUERY_LENGTH:
                return query
    return None


def find_first_video_id(query: str) -> str | None:
    """Ask the YouTube Data API for the first matching video. None if unavailable."""
    api_key = os.getenv("YOUTUBE_API_KEY", "").strip()
    if not api_key:
        return None
    try:
        response = httpx.get(
            API_URL,
            params={"part": "snippet", "type": "video", "maxResults": 1, "q": query, "key": api_key},
            timeout=5.0,
        )
        response.raise_for_status()
        items = response.json().get("items", [])
        return items[0]["id"]["videoId"] if items else None
    except Exception:
        # Never print the error: its text can contain the request URL with the key.
        return None


def play_on_youtube(text: str) -> str | None:
    """Open the video (or search) for the request. None if it is not a play request."""
    query = extract_youtube_query(text)
    if query is None:
        return None
    video_id = find_first_video_id(query)
    if video_id:
        url = WATCH_URL + video_id
        message = f"Playing the first YouTube result for {query}."
    else:
        url = SEARCH_URL + quote_plus(query)
        message = f"Opened YouTube search for {query}."
    if webbrowser.open(url):
        return message
    return "I could not open YouTube on this computer."
