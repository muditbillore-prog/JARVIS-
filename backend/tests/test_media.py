import pytest

from services import media


@pytest.fixture(autouse=True)
def no_api_key(monkeypatch):
    monkeypatch.delenv("YOUTUBE_API_KEY", raising=False)


@pytest.mark.parametrize(
    "text, expected",
    [
        ("play arijit singh songs on youtube", "arijit singh songs"),
        ("Open YouTube and play lofi music.", "lofi music"),
        ("open youtube and search python tutorial", "python tutorial"),
        ("youtube par kesariya chalao", "kesariya"),
        ("search cute cats on youtube!", "cute cats"),
        ("\u092f\u0942\u091f\u094d\u092f\u0942\u092c \u092a\u0930 \u0915\u0947\u0938\u0930\u093f\u092f\u093e \u091a\u0932\u093e\u0913", "\u0915\u0947\u0938\u0930\u093f\u092f\u093e"),
        ("Open YouTube and play Dhurandhar song and play the one which comes first", "Dhurandhar song"),
        ("Open YouTube, and play Khat song.", "Khat song"),
        ("open you tube and play khat song", "khat song"),
        ("open youtube play khat song", "khat song"),
        ("Open YouTube & play Khat song", "Khat song"),
        ("Can you open YouTube and play Khat song please", "Khat song"),
        ("Jarvis, open youtube and play Khat song now", "Khat song"),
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


def test_play_opens_search_without_api_key(monkeypatch):
    opened = []
    monkeypatch.setattr(media.webbrowser, "open", lambda url: opened.append(url) or True)

    reply = media.play_on_youtube("play lofi beats on youtube")

    assert opened == ["https://www.youtube.com/results?search_query=lofi+beats"]
    assert "lofi beats" in reply


def test_play_opens_first_video_when_found(monkeypatch):
    opened = []
    monkeypatch.setattr(media, "find_first_video_id", lambda query: "abc123XYZ_-")
    monkeypatch.setattr(media.webbrowser, "open", lambda url: opened.append(url) or True)

    reply = media.play_on_youtube("open youtube and play khat song")

    assert opened == ["https://www.youtube.com/watch?v=abc123XYZ_-"]
    assert "khat song" in reply


def test_play_does_nothing_for_other_text(monkeypatch):
    monkeypatch.setattr(media.webbrowser, "open", lambda url: pytest.fail("should not open"))

    assert media.play_on_youtube("hello there") is None


def test_find_first_video_id_reads_api_reply(monkeypatch):
    monkeypatch.setenv("YOUTUBE_API_KEY", "fake-key")

    class FakeResponse:
        def raise_for_status(self):
            pass

        def json(self):
            return {"items": [{"id": {"videoId": "vid12345678"}}]}

    monkeypatch.setattr(media.httpx, "get", lambda *args, **kwargs: FakeResponse())

    assert media.find_first_video_id("khat song") == "vid12345678"


def test_find_first_video_id_survives_errors(monkeypatch):
    monkeypatch.setenv("YOUTUBE_API_KEY", "fake-key")

    def boom(*args, **kwargs):
        raise RuntimeError("something with a secret url")

    monkeypatch.setattr(media.httpx, "get", boom)

    assert media.find_first_video_id("x") is None
