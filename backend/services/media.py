"""Play-on-YouTube helper.

Opens a YouTube search for what the user asked. The AI model is never involved:
the text is matched by fixed patterns, and only the youtube.com search page is opened.
"""

import re
import webbrowser
from urllib.parse import quote_plus

MAX_QUERY_LENGTH = 100
SEARCH_URL = "https://www.youtube.com/results?search_query="

# Hindi words written as unicode escapes: YouTube, "on", "play"
YOUTUBE_HI = r"\u092f\u0942\u091f\u094d\u092f\u0942\u092c"
ON_HI = r"(?:\u092a\u0930|\u092a\u0947)"
PLAY_HI = r"(?:\u091a\u0932\u093e\u0913|\u092c\u091c\u093e\u0913|\u0932\u0917\u093e\u0913)"

_PATTERNS = [
    re.compile(r"^(?:please\s+)?open\s+youtube\s+(?:and|then)\s+(?:play|search(?:\s+for)?)\s+(.+)$", re.IGNORECASE),
    re.compile(r"^(?:please\s+)?(?:play|search(?:\s+for)?)\s+(.+?)\s+(?:on|in)\s+youtube$", re.IGNORECASE),
    re.compile(r"^(?:please\s+)?youtube\s+(?:par|pe)\s+(.+?)\s+(?:chalao|bajao|play\s+karo|laga\s*do|lagao|search\s+karo)$", re.IGNORECASE),
    re.compile(r"^(?:please\s+)?(.+?)\s+youtube\s+(?:par|pe)\s+(?:chalao|bajao|play\s+karo|laga\s*do|lagao)$", re.IGNORECASE),
    re.compile("^" + YOUTUBE_HI + r"\s+" + ON_HI + r"\s+(.+?)\s+" + PLAY_HI + "$"),
]


_TRAILING = re.compile(r"\s+and\s+(?:play|open|click)\b", re.IGNORECASE)


def extract_youtube_query(text: str) -> str | None:
    """Return the search words if the text asks to play something on YouTube."""
    cleaned = text.strip().strip(" .,!?\u0964")
    for pattern in _PATTERNS:
        match = pattern.match(cleaned)
        if match:
            query = match.group(1).strip(" .,!?\u0964")
            query = _TRAILING.split(query, maxsplit=1)[0].strip(" .,!?\u0964")
            if query and len(query) <= MAX_QUERY_LENGTH:
                return query
    return None


def play_on_youtube(text: str) -> str | None:
    """Open a YouTube search for the request. Returns a reply, or None if not a play request."""
    query = extract_youtube_query(text)
    if query is None:
        return None
    if webbrowser.open(SEARCH_URL + quote_plus(query)):
        return f"Opened YouTube search for {query}."
    return "I could not open YouTube on this computer."
