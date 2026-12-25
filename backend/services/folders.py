import os
import re
import unicodedata
from pathlib import Path

from services.actions import clean_name

# English: "open college folder", "open my college folder", "open folder college",
# "open college" and "/folder college"
PATTERN = re.compile(
    r"^(?:/folder\s+|open\s+(?:my\s+|the\s+)?(?:folder\s+)?)(.+?)(?:\s+folder)?$",
    re.IGNORECASE,
)

# Hindi and Hinglish: "sonarx folder kholo", "सोनार एक्स फोल्डर खोल"
HINDI_PATTERN = re.compile(
    r"^(.+?)\s*(?:folder|फ\u093c?ोल्डर)\s*(?:खोलिए|खोलिये|खोलो|खोल|kholo|khol|open|ओपन)$",
    re.IGNORECASE,
)


def _key(name: str) -> str:
    """Make a spoken or typed name comparable."""
    return unicodedata.normalize("NFC", clean_name(name))


def load_folders() -> dict[str, Path]:
    """Read JARVIS_FOLDERS: name=path;name|alias|alias=path"""
    folders = {}
    for part in os.getenv("JARVIS_FOLDERS", "").split(";"):
        names, separator, path = part.partition("=")
        if not separator or not path.strip():
            continue
        for name in names.split("|"):
            key = _key(name)
            if key:
                folders[key] = Path(path.strip())
    return folders


def _open_in_explorer(path: Path) -> None:
    os.startfile(path)  # Windows only: opens the folder in File Explorer


def open_folder_request(text: str) -> str | None:
    """Open an approved folder. Returns None if the text is not a folder request."""
    cleaned = unicodedata.normalize("NFC", text.strip()).rstrip(".!?।")
        # Drop endings such as "from local disk T" or "in D drive"
    cleaned = re.sub(
        r"\s+(?:from|in|on)\s+(?:the\s+)?(?:(?:local\s+)?(?:disk|drive)\s+[a-z]:?|[a-z]\s+drive)$",
        "",
        cleaned,
        flags=re.IGNORECASE,
    )
    match = (
        PATTERN.match(cleaned)
        or HINDI_PATTERN.match(cleaned)
        or re.match(r"^(.+?)\s+folder$", cleaned, re.IGNORECASE)
    )
    if not match:
        return None

    folders = load_folders()
    name = _key(match.group(1))
    path = folders.get(name)

    if path is None:
        # Only answer unknown names when the user clearly asked for a folder.
        if cleaned.lower().startswith("/folder"):
            known = ", ".join(sorted(folders)) or "none set up yet"
            return f"I do not know that folder. Folders I can open: {known}."
        return None

    if not path.is_dir():
        return f"The folder for {name} was not found on this computer."

    try:
        _open_in_explorer(path)
    except OSError:
        return f"I could not open the {name} folder."

    return f"Opened {name} folder."