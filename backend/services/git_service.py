import subprocess
from pathlib import Path

# The tool may only look at the JARVIS project folder (the parent of backend/).
PROJECT_ROOT = Path(__file__).resolve().parents[2]


def get_git_status() -> str:
    """Return a readable, read-only summary of `git status` for the JARVIS folder."""
    try:
        result = subprocess.run(
            ["git", "status", "--short", "--branch"],
            cwd=PROJECT_ROOT,
            capture_output=True,
            text=True,
            timeout=10,
        )
    except FileNotFoundError:
        return "Git is not installed or not on the PATH."
    except subprocess.TimeoutExpired:
        return "Git took too long to respond."

    if result.returncode != 0:
        return "Could not read the Git status."

    lines = [line for line in result.stdout.splitlines() if line.strip()]
    branch = lines[0].removeprefix("## ") if lines else "unknown"
    changes = lines[1:]

    reply = ["Git status for JARVIS", f"Branch: {branch}"]
    if changes:
        reply.append(f"Changed files ({len(changes)}):")
        reply.extend(changes)
    else:
        reply.append("Working tree clean: nothing to commit.")
    return "\n".join(reply)