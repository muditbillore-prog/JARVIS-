from services.web_search import build_web_prompt, web_query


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