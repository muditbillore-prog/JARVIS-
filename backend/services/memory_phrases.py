import re

# Phrases that clearly ask JARVIS to remember something.
# English, Hinglish (English letters) and Hindi (Devanagari).
_PATTERNS = [
    r"^(?:please\s+)?remember\s+that\s+(.+)$",
    r"^(?:please\s+)?remember\s+(my\s+.+)$",
    r"^yaad\s+rakh(?:o|na)\s+(?:ki\s+)?(.+)$",
    r"^(.+?)\s+yaad\s+rakh(?:o|na)$",
    r"^याद\s+रख(?:ो|ना)\s+(?:कि\s+)?(.+)$",
    r"^(.+?)\s+याद\s+रख(?:ो|ना)$",
]


def extract_memory_request(text: str) -> str | None:
    """Return the fact to save if the message asks JARVIS to remember it."""
    cleaned = text.strip().rstrip(".!?। ").strip()

    for pattern in _PATTERNS:
        match = re.match(pattern, cleaned, flags=re.IGNORECASE | re.DOTALL)
        if match:
            fact = match.group(1).strip()
            if fact:
                return fact

    return None