import asyncio

import httpx

from services.web_search import build_web_prompt, web_query, follow_up_query, search_web


def test_live_questions_are_searched():
    assert web_query("what is the gold rate today") == "what is the gold rate today"
    assert web_query("/web IPL winner") == "IPL winner"
    assert web_query("आज सोने का भाव क्या है")


def test_personal_chat_is_not_searched():
    assert web_query("kal mera exam hai") is None
    assert web_query("what are my tasks") is None


def test_prompt_contains_source():
    text = build_web_prompt("gold rate", [{"url": "https://example.com/a", "content": "sample"}])
    assert "example.com" in text

def _asked(*questions):
    return [{"role": "user", "content": question} for question in questions]


def test_follow_up_swaps_the_item():
    assert follow_up_query("and silver?", _asked("gold rate today")) == "silver rate today"
    assert follow_up_query("aur chandi ka?", _asked("sona ka bhav")) == "chandi ka bhav"


def test_follow_up_swaps_the_city_after_another_follow_up():
    history = _asked("weather in Indore", "and Bhopal?")
    assert follow_up_query("what about Pune", history) == "weather in Pune"


def test_no_follow_up_without_an_earlier_search():
    assert follow_up_query("and silver?", _asked("tell me a joke")) is None
    assert follow_up_query("and silver?", []) is None


def test_small_talk_is_not_searched():
    for text in ("what about you", "and thanks", "and why is that"):
        assert follow_up_query(text, _asked("gold rate today")) is None


def _fake_tavily(monkeypatch, answers):
    """Replace the internet with a list of prepared answers and record the requests."""
    sent = []

    async def fake_post(self, url, headers=None, json=None):
        sent.append(json)
        return httpx.Response(
            200, json={"results": answers.pop(0)}, request=httpx.Request("POST", url)
        )

    monkeypatch.setenv("TAVILY_API_KEY", "test-key")
    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)
    return sent


def test_prices_ask_for_recent_pages_then_fall_back(monkeypatch):
    sent = _fake_tavily(monkeypatch, [[], [{"content": "x"}]])
    assert asyncio.run(search_web("gold rate today"))
    assert sent[0]["time_range"] == "week"
    assert "time_range" not in sent[1]


def test_other_searches_are_not_limited_by_date(monkeypatch):
    sent = _fake_tavily(monkeypatch, [[{"content": "x"}]])
    assert asyncio.run(search_web("who invented the telephone"))
    assert "time_range" not in sent[0]


def test_a_bare_place_is_a_follow_up():
    history = _asked("gold rate today in India")
    assert follow_up_query("in indore", history) == "gold rate today in indore"


def test_asking_about_the_reply_is_not_searched():
    for text in ("in short", "in hindi", "in simple words"):
        assert follow_up_query(text, _asked("gold rate today")) is None
