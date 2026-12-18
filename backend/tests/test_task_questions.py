from fastapi.testclient import TestClient

import main
from services.task_questions import describe_tasks, is_task_question


def test_task_questions_are_recognised():
    for phrase in [
        "what are my tasks",
        "What are my pending tasks?",
        "show me my tasks",
        "list my open tasks.",
        "do I have any tasks",
        "my tasks",
        "mere tasks",
        "मेरे टास्क क्या हैं",
        "मेरे टास्क दिखाओ",
        "mere kaam batao",
    ]:
        assert is_task_question(phrase), phrase


def test_ordinary_sentences_are_not_task_questions():
    for phrase in [
        "add task buy milk",
        "my tasks are boring and too long",
        "what is a task queue",
        "tell me a story",
        "/task finish report",
    ]:
        assert not is_task_question(phrase), phrase


def test_describe_lists_only_open_tasks():
    tasks = [
        {"title": "Write report", "done": False},
        {"title": "Old thing", "done": True},
        {"title": "Email Sir", "done": 0},
    ]
    reply = describe_tasks(tasks)
    assert "2 open tasks and 1 completed" in reply
    assert "1. Write report" in reply
    assert "2. Email Sir" in reply
    assert "Old thing" not in reply


def test_describe_empty_and_all_done():
    assert "no tasks yet" in describe_tasks([])
    assert "no open tasks" in describe_tasks([{"title": "x", "done": True}])


def test_describe_limits_the_list():
    tasks = [{"title": f"t{i}", "done": False} for i in range(15)]
    reply = describe_tasks(tasks)
    assert "15 open tasks" in reply
    assert "...and 5 more." in reply


def test_chat_answers_from_tasks_without_calling_the_ai(monkeypatch):
    ai_calls = []

    async def fake_generate_response(message, history, memories=None, **kwargs):
        ai_calls.append(message)
        return {"reply": "echo"}

    monkeypatch.setattr(main, "generate_response", fake_generate_response)
    monkeypatch.setattr(
        main.database,
        "list_tasks",
        lambda: [{"title": "Finish JARVIS", "done": False}],
    )

    reply = TestClient(main.app).post(
        "/api/chat", json={"message": "what are my tasks"}
    ).json()["reply"]
    assert "1 open task" in reply
    assert "Finish JARVIS" in reply
    assert ai_calls == []