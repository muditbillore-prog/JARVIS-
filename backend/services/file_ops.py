import re
import shutil
import time

from services.folders import _key, load_folders

# "copy report.pdf from downloads to sonarx" (or "move ...")
PATTERN = re.compile(
    r"^(copy|move)\s+(?:the\s+|file\s+)?(.+?)\s+from\s+(.+?)\s+to\s+(.+?)$",
    re.IGNORECASE,
)
YES = {"yes", "y", "yeah", "yep", "ok", "okay", "confirm", "haan", "han", "हाँ", "हां", "हा", "जी"}
NO = {"no", "n", "nope", "cancel", "nahi", "nahin", "नहीं", "ना"}
PENDING_SECONDS = 120

# The one action that is waiting for a yes or no.
_pending: dict | None = None


def _run(action: dict) -> str:
    source, target = action["source"], action["target"]
    if not source.is_file() or target.exists():
        return "That changed in the meantime, so I stopped. Please ask again."

    try:
        if action["verb"] == "copy":
            shutil.copy2(source, target)
        else:
            shutil.move(str(source), str(target))
    except OSError:
        return "I could not finish that. Please check the folders."

    done = "Copied" if action["verb"] == "copy" else "Moved"
    return f"{done} {source.name} to {action['dest_name']}."


def handle_file_request(text: str) -> str | None:
    """Ask before copying or moving a file between approved folders.
    Returns None if the text is not about this."""
    global _pending

    if _pending is not None and time.monotonic() > _pending["expires"]:
        _pending = None

    word = text.strip().strip(" .,!?।").lower()
    if _pending is not None and word in YES:
        action, _pending = _pending, None
        return _run(action)
    if _pending is not None and word in NO:
        _pending = None
        return "Okay, I cancelled that."

    match = PATTERN.match(text.strip().rstrip(".!?"))
    if not match:
        return None

    verb = match.group(1).lower()
    filename = match.group(2).strip().strip("\"'")
    folders = load_folders()
    source_name, dest_name = _key(match.group(3)), _key(match.group(4))
    source_dir, dest_dir = folders.get(source_name), folders.get(dest_name)

    if source_dir is None and dest_dir is None:
        return None  # an ordinary sentence, not one of my folders
    if source_dir is None or dest_dir is None:
        known = ", ".join(sorted(folders)) or "none set up yet"
        return f"I can only use these folders: {known}."

    if filename in ("", ".", "..") or "/" in filename or "\\" in filename:
        return "Please give just a file name, without a folder path."
    if source_dir == dest_dir:
        return "Please pick two different folders."
    if not source_dir.is_dir() or not dest_dir.is_dir():
        return "One of those folders was not found on this computer."

    source = source_dir / filename
    target = dest_dir / filename
    if source.resolve().parent != source_dir.resolve() or not source.is_file():
        return f"I could not find a file called {filename} in {source_name}."
    if target.exists():
        return f"{filename} already exists in {dest_name}. I will not overwrite it."

    _pending = {
        "verb": verb,
        "source": source,
        "target": target,
        "dest_name": dest_name,
        "expires": time.monotonic() + PENDING_SECONDS,
    }
    note = f" The original will be removed from {source_name}." if verb == "move" else ""
    return f"{verb.capitalize()} {filename} from {source_name} to {dest_name}?{note} Say yes or no."