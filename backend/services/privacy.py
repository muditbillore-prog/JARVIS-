"""Hide contact details before file text is sent to the AI."""
import re

_EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
_NUMBER = re.compile(r"\+?\(?\d[\d \t().-]{8,}\d")


def _hide_number(match: re.Match) -> str:
    # Ten or more digits looks like a phone or ID number; "2022 - 2026" stays.
    digits = sum(character.isdigit() for character in match.group(0))
    return "[number hidden]" if digits >= 10 else match.group(0)


def hide_contacts(text: str) -> str:
    return _NUMBER.sub(_hide_number, _EMAIL.sub("[email hidden]", text))
