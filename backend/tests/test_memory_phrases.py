import pytest

from services.memory_phrases import extract_memory_request


@pytest.mark.parametrize(
    "text, fact",
    [
        ("Remember that my name is Mudit.", "my name is Mudit"),
        ("please remember my birthday is in May", "my birthday is in May"),
        ("yaad rakho ki mera naam Mudit hai", "mera naam Mudit hai"),
        ("mera naam Mudit hai yaad rakhna", "mera naam Mudit hai"),
        ("याद रखो कि मेरा नाम मुदित है", "मेरा नाम मुदित है"),
    ],
)
def test_remember_phrases_are_recognized(text, fact):
    assert extract_memory_request(text) == fact


@pytest.mark.parametrize(
    "text",
    [
        "remember when we talked about AI?",
        "Remember to buy milk",
        "do you remember my name?",
        "remember",
        "hello there",
    ],
)
def test_other_messages_are_ignored(text):
    assert extract_memory_request(text) is None