import os
import re
from pathlib import Path

from services.actions import clean_name

# Matches: "open college folder", "open my college folder", "open folder college",
# "open college" and "/folder college"
PATTERN = re.compile(
    r"^(?:/folder\s+|open\s+(?:my\s+|the\s+)?(?:folder\s+)?)(.+?)(?:\s+folder)?$",
    re.IGNORECASE,
)


def load_folders() -> dict[str, Path]:
    """Read the approved folders from JARVIS_FOLDERS: name=path;name=path"""
    folders = {}
    for part in os.getenv("JARVIS_FOLDERS", "").split(";"):
        name, separator, path = part.partition("=")
        key = clean_name(name)
        if separator and key and path.strip():
            folders[key] = Path(path.strip())
    return folders


def _open_in_explorer(path: Path) -> None:
    os.startfile(path)  # Windows only: opens the folder in File Explorer


def open_folder_request(text: str) -> str | None:
    """Open an approved folder. Returns None if the text is not a folder request."""
    cleaned = text.strip().rstrip(".!?")
    match = PATTERN.match(cleaned)
    if not match:
        return None

    folders = load_folders()
    name = clean_name(match.group(1))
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