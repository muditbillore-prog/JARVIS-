"""Answer "what are my tasks?" questions from the saved task list.

Nothing here calls the AI and nothing is changed.
"""
import re
import unicodedata

MAX_LISTED = 10

ENGLISH = re.compile(
    r"^(?:(?:hey\s+)?jarvis[\s,]+)?(?:please\s+)?(?:(?:can|could)\s+you\s+)?"
    r"(?:"
    r"what\s+(?:are|is)\s+(?:my|our)\s+(?:pending\s+|open\s+)?tasks?"
    r"|(?:show|list|tell|read)\s+(?:me\s+)?(?:my|our|the)\s+(?:pending\s+|open\s+)?tasks?"
    r"|what(?:\s+(?:have|did))?\s+(?:we|i)\s+(?:save|saved|have)\s+in\s+(?:my|our|the)\s+tasks?"
    r"|what(?:'s|\s+is)\s+in\s+(?:my|our|the)\s+tasks?"
    r"|do\s+(?:i|we)\s+have\s+any\s+(?:pending\s+|open\s+)?tasks?"
    r"|(?:my|our)\s+(?:pending\s+|open\s+)?tasks?"
    r")$",
    re.IGNORECASE,
)

HINDI = re.compile(
    r"^(?:mere|मेरे)\s+(?:pending\s+)?(?:tasks?|task|kaam|टास्क|काम)"
    r"(?:\s+(?:kya|kaun\s*se|dikhao|batao|hai|hain|क्या|कौन\s*से|दिखाओ|बताओ|है|हैं))*$",
    re.IGNORECASE,
)


def _clean(text: str) -> str:
    text = unicodedata.normalize("NFC", text).strip().strip(".!?।").strip()
    return re.sub(r"\s+", " ", text)


def is_task_question(text: str) -> bool:
    cleaned = _clean(text)
    return bool(ENGLISH.match(cleaned) or HINDI.match(cleaned))


def describe_tasks(tasks: list[dict]) -> str:
    open_tasks = [task for task in tasks if not task.get("done")]
    done_count = len(tasks) - len(open_tasks)

    if not open_tasks:
        if done_count:
            return f"You have no open tasks. {done_count} completed."
        return "You have no tasks yet. Say 'add task' and what to do."

    lines = [f"{number}. {task['title']}" for number, task in enumerate(open_tasks[:MAX_LISTED], 1)]
    if len(open_tasks) > MAX_LISTED:
        lines.append(f"...and {len(open_tasks) - MAX_LISTED} more.")

    word = "task" if len(open_tasks) == 1 else "tasks"
    summary = f"You have {len(open_tasks)} open {word}"
    if done_count:
        summary += f" and {done_count} completed"
    return summary + ":\n" + "\n".join(lines)