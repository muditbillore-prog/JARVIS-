import pytest

from services import media


@pytest.mark.parametrize(
    "text, expected",
    [
        ("play arijit singh songs on youtube", "arijit singh songs"),
        ("Open YouTube and play lofi music.", "lofi music"),
        ("open youtube and search python tutorial", "python tutorial"),
        ("youtube par kesariya chalao", "kesariya"),
        ("search cute cats on youtube!", "cute cats"),
        ("Open YouTube and play Dhurandhar song and play the one which comes first", "Dhurandhar song"),
        ("\u092f\u0942\u091f\u094d\u092f\u0942\u092c \u092a\u0930 \u0915\u0947\u0938\u0930\u093f\u092f\u093e \u091a\u0932\u093e\u0913", "\u0915\u0947\u0938\u0930\u093f\u092f\u093e"),
    ],
)
def test_extract_youtube_query(text, expected):
    assert media.extract_youtube_query(text) == expected


@pytest.mark.parametrize(
    "text",
    [
        "hello",
        "open youtube",
        "play on youtube",
        "how do I play guitar",
        "remember that I play on youtube",
    ],
)
def test_ignores_other_text(text):
    assert media.extract_youtube_query(text) is None


def test_play_opens_youtube_search(monkeypatch):
    opened = []
    monkeypatch.setattr(media.webbrowser, "open", lambda url: opened.append(url) or True)

    reply = media.play_on_youtube("play lofi beats on youtube")

    assert opened == ["https://www.youtube.com/results?search_query=lofi+beats"]
    assert "lofi beats" in reply


def test_play_does_nothing_for_other_text(monkeypatch):
    monkeypatch.setattr(media.webbrowser, "open", lambda url: pytest.fail("should not open"))

    assert media.play_on_youtube("hello there") is None
