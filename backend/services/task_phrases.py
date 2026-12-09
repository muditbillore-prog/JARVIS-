import re

# Matches: "add task X", "add a task: X", "add a new task to X", "/task X"
PATTERN = re.compile(
    r"^(?:/task\s+|add\s+(?:a\s+)?(?:new\s+)?task\b[\s:,\-]*(?:to\s+)?)(.+)$",
    re.IGNORECASE,
)


def extract_task_request(text: str) -> str | None:
    match = PATTERN.match(text.strip())
    if not match:
        return None
    title = match.group(1).strip().rstrip(".!").strip()
    return title or None