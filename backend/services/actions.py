import webbrowser
import re
import webbrowser


# "open my youtube", "WhatsApp.", "jarvis open gmail please", "youtube kholo"
SITE_PATTERN = re.compile(
    r"^(?:(?:hey\s+)?jarvis[\s,]+)?(?:please\s+)?(?:open\s+(?:my\s+|the\s+)?)?"
    r"(.+?)(?:\s+web)?(?:\s+(?:please|kholo|khol\s+do))?$",
    re.IGNORECASE,
)


def site_request(text: str) -> str | None:
    """Return the approved site the message asks for, or None."""
    match = SITE_PATTERN.match(text.strip().rstrip(".!?।"))
    if not match:
        return None
    name = clean_name(match.group(1))
    return name if name in ALLOWED_SITES else None

# JARVIS can only open the sites in this list. Nothing else is ever opened.
ALLOWED_SITES = {
    "youtube": "https://www.youtube.com",
    "google": "https://www.google.com",
    "gmail": "https://mail.google.com",
    "github": "https://github.com",
    "whatsapp": "https://web.whatsapp.com",
}


def clean_name(text: str) -> str:
    """Make a spoken or typed site name comparable: 'Open You Tube.' -> 'youtube'."""
    return text.strip(" .,!?").replace(" ", "").lower()


def open_site(name: str) -> str:
    """Open one of the approved sites in the default browser."""
    key = clean_name(name)
    url = ALLOWED_SITES.get(key)

    if url is None:
        return "I can only open: " + ", ".join(sorted(ALLOWED_SITES)) + "."

    if not webbrowser.open(url):
        return f"I could not open {key} on this computer."

    return f"Opened {key}."