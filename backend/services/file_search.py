"""Find files by name inside the approved folders. This module reads names only."""

import os
import re
from pathlib import Path

from services.folders import load_folders

MAX_RESULTS = 8
SKIP_DIRS = {"node_modules", "venv", "__pycache__", "dist"}

_START = r"^(?:(?:hey\s+)?jarvis[\s,]+)?(?:please\s+)?"
_PATTERNS = [
    re.compile(_START + r"(?:find|locate|search(?:\s+for)?)\s+(?:my\s+|the\s+)?file\s+(.+)$", re.IGNORECASE),
    re.compile(_START + r"(?:find|locate|search(?:\s+for)?)\s+(?:my\s+|the\s+)?(.+?)\s+file$", re.IGNORECASE),
    re.compile(_START + r"(?:find|locate)\s+(?:my\s+|the\s+)?(resume|cv)$", re.IGNORECASE),
    re.compile(_START + r"where\s+is\s+(?:my\s+|the\s+)?(.+?)\s+file$", re.IGNORECASE),
    re.compile(_START + r"(?:meri\s+|mera\s+)?(.+?)\s+file\s+(?:dhoondo|dhundo|kahan\s+hai)$", re.IGNORECASE),
]


def extract_file_query(text: str) -> str | None:
    cleaned = text.strip().rstrip(".!?।")
    for pattern in _PATTERNS:
        match = pattern.match(cleaned)
        if match:
            return match.group(1).strip()
    return None


def find_files(
    query: str, folders: list[Path], suffixes: tuple[str, ...] = ()
) -> list[Path]:
    words = query.lower().split()
    found: list[Path] = []
    for folder in folders:
        for root, dirs, files in os.walk(folder):
            # Skip hidden and bulky folders
            dirs[:] = [d for d in dirs if not d.startswith(".") and d not in SKIP_DIRS]
            for name in files:
                if name.startswith(".") or not all(word in name.lower() for word in words):
                    continue
                if suffixes and not name.lower().endswith(suffixes):
                    continue
                path = Path(root) / name
                if path not in found:
                    found.append(path)
                if len(found) >= MAX_RESULTS:
                    return found
    return found


def find_files_request(text: str) -> str | None:
    """Answer a "find file" request. None if the text is not one."""
    query = extract_file_query(text)
    if query is None:
        return None
    found = find_files(query, list(dict.fromkeys(load_folders().values())))
    if not found:
        return f"I found no file with '{query}' in its name in the approved folders."
    return "Here is what I found:\n" + "\n".join(str(path) for path in found)