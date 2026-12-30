"""Track job applications. Saved locally, never sent to the AI."""
import re
from contextlib import closing
from datetime import date

import database

_START = r"^(?:(?:hey\s+)?jarvis[\s,]+)?(?:please\s+)?"
_STATUS = r"(applied|test|interview|offer|rejected)"
OPEN_STATUSES = ("applied", "test", "interview")


def _pattern(body: str) -> re.Pattern:
    return re.compile(_START + body + "$", re.IGNORECASE)


# "I applied to TCS for data analyst", "add application Infosys"
_ADD = [
    _pattern(r"(?:i\s+(?:have\s+)?)?applied\s+(?:to|at)\s+(?P<company>.+?)(?:\s+(?:for|as)\s+(?P<role>.+))?"),
    _pattern(r"(?:i\s+(?:have\s+)?)?applied\s+for\s+(?P<role>.+?)\s+(?:at|in)\s+(?P<company>.+)"),
    _pattern(r"add\s+(?:job\s+)?application\s+(?P<company>.+?)(?:\s+for\s+(?P<role>.+))?"),
    _pattern(r"maine\s+(?P<company>.+?)\s+(?:mein|me)\s+apply\s+kiya(?:\s+hai)?"),
]
# "update TCS to interview", "TCS status rejected"
_UPDATE = [
    _pattern(r"(?:update|mark|change)\s+(?P<company>.+?)\s+(?:status\s+)?(?:to|as)\s+" + _STATUS.replace("(", "(?P<status>")),
    _pattern(r"(?P<company>.+?)\s+(?:application\s+)?status\s+(?:is\s+)?" + _STATUS.replace("(", "(?P<status>")),
]
_DELETE = _pattern(r"(?:delete|remove)\s+(?:job\s+)?application\s+(?P<company>.+)")
_LIST = _pattern(
    r"(?:(?:show|list|what\s+are|which)\s+)?(?:all\s+)?(?:of\s+)?(?:my\s+|the\s+)?(?:job\s+)?"
    r"applications?(?:\s+are)?(?:\s+(?P<filter>pending))?|(?:show|list)\s+(?:my\s+)?jobs?\s+tracker"
)


def _connect():
    conn = database.get_connection()
    conn.execute(
        "CREATE TABLE IF NOT EXISTS applications (id INTEGER PRIMARY KEY AUTOINCREMENT, "
        "company TEXT NOT NULL, role TEXT NOT NULL, status TEXT NOT NULL, applied_on TEXT NOT NULL)"
    )
    return conn


def _add(company: str, role: str) -> str:
    if len(company.split()) > 6 or len(company) > 80 or len(role) > 80:
        return "Please give just the company name, for example: I applied to TCS for data analyst."
    with closing(_connect()) as conn, conn:
        conn.execute(
            "INSERT INTO applications (company, role, status, applied_on) VALUES (?, ?, 'applied', ?)",
            (company, role, date.today().isoformat()),
        )
    return f"Saved your application to {company}" + (f" for {role}." if role else ".")


def _update(company: str, status: str) -> str | None:
    with closing(_connect()) as conn, conn:
        changed = conn.execute(
            "UPDATE applications SET status = ? WHERE lower(company) = lower(?)", (status, company)
        ).rowcount
    return f"{company} is now marked as {status}." if changed else None


def _delete(company: str) -> str:
    with closing(_connect()) as conn, conn:
        removed = conn.execute(
            "DELETE FROM applications WHERE lower(company) = lower(?)", (company,)
        ).rowcount
    return f"Deleted the application to {company}." if removed else f"I have no application to {company}."


def _list(pending_only: bool) -> str:
    with closing(_connect()) as conn:
        rows = conn.execute("SELECT * FROM applications ORDER BY id").fetchall()
    if pending_only:
        rows = [row for row in rows if row["status"] in OPEN_STATUSES]
    if not rows:
        return "No pending applications." if pending_only else "You have no saved applications yet."
    lines = [
        f"{row['company']}" + (f" ({row['role']})" if row["role"] else "")
        + f": {row['status']}, applied {row['applied_on']}"
        for row in rows
    ]
    title = "Pending applications" if pending_only else "Your applications"
    return f"{title} ({len(rows)}):\n" + "\n".join(lines)


def job_request(text: str) -> str | None:
    """Handle a job tracker command. None if the text is not one."""
    cleaned = text.strip().rstrip(".!?।")

    for pattern in _UPDATE:
        if match := pattern.match(cleaned):
            # An unknown company may be an ordinary sentence, so let others handle it.
            return _update(match["company"].strip(), match["status"].lower())
    if match := _DELETE.match(cleaned):
        return _delete(match["company"].strip())
    if match := _LIST.match(cleaned):
        return _list(bool(match["filter"]))
    for pattern in _ADD:
        if match := pattern.match(cleaned):
            return _add(match["company"].strip(), (match.groupdict().get("role") or "").strip())
    return None