"""Write an email with the AI and open it in Gmail. JARVIS never sends it."""
import re
import webbrowser
from urllib.parse import quote, urlencode

# Windows can fail to open very long links, so longer drafts are pasted by hand.
MAX_URL_LENGTH = 2000

EMAIL_INSTRUCTIONS = """
You write emails for the user to check and send themselves.
Reply with only the email: first a line "Subject: ...", then an empty line, then the body.
Write plain text without markdown. Keep it short and polite, in English unless asked otherwise.
Never invent names, companies, dates, skills or experience. Use a placeholder in
square brackets, such as [company name], for anything you were not told.
"""

_START = r"^(?:(?:hey\s+)?jarvis[\s,]+)?(?:please\s+)?"
_PATTERNS = [
    # "write a mail to HR for an internship", "draft an email about leave"
    re.compile(
        _START + r"(?:write|draft|compose|prepare|send)\s+(?:me\s+)?(?:(?:a|an|one)\s+)?"
        # up to two describing words ("leave", "short formal"), but not "poem about mail"
        r"(?:(?!(?:about|on|of|for|to|poem|story|essay|song|code)\b)[\w-]+\s+){0,2}?"
        r"(?:e-?mail|mail)\b"
        r"(?!\s+(?:validation|validator|function|regex|server|script)\b)",
        re.IGNORECASE,
    ),
    # "HR ko internship ke liye mail likho"
    re.compile(
        r"\b(?:e-?mail|mail)\s+(?:likho|likh\s+do|draft\s+karo|bana\s+do|banao)\b",
        re.IGNORECASE,
    ),
]
_ADDRESS = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")


def is_email_request(text: str) -> bool:
    return any(pattern.search(text.strip()) for pattern in _PATTERNS)


def build_email_prompt(text: str, memories: list[dict] | None = None) -> str:
    prompt = f"Write the email for this request: {text.strip()}"
    if memories:
        facts = "\n".join(f"- {item['content']}" for item in memories)
        prompt += f"\n\nFacts about the sender, use only if relevant:\n{facts}"
    return prompt


def split_draft(draft: str) -> tuple[str, str]:
    """Separate the 'Subject:' line from the body."""
    first, _, rest = draft.strip().partition("\n")
    if first.lower().startswith("subject:"):
        return first[len("subject:"):].strip(), rest.strip()
    return "", draft.strip()


def compose_url(to: str, subject: str, body: str) -> str:
    fields = {"view": "cm", "fs": "1", "to": to, "su": subject, "body": body}
    return "https://mail.google.com/mail/?" + urlencode(fields, quote_via=quote)


def open_email_draft(request: str, draft: str) -> str:
    """Open Gmail with the draft filled in and return the reply for the chat."""
    found = _ADDRESS.search(request)
    to = found.group(0) if found else ""
    subject, body = split_draft(draft)

    url = compose_url(to, subject, body)
    note = "I opened it in Gmail, Sir. Please check it and press Send yourself."
    if len(url) > MAX_URL_LENGTH:
        url = compose_url(to, subject, "")
        note = "I opened Gmail, Sir. The draft is long, so please copy the text from here."

    if not webbrowser.open(url):
        note = "I could not open Gmail, Sir, but here is the draft."

    return f"{note}\n\nSubject: {subject}\n\n{body}"
