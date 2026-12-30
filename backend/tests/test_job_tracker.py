from fastapi.testclient import TestClient

import main
from services.job_tracker import job_request


def test_add_update_list_and_delete():
    assert "TCS for data analyst" in job_request("I applied to TCS for data analyst.")
    assert "Infosys" in job_request("Jarvis, applied for developer at Infosys")
    assert "Wipro" in job_request("maine Wipro mein apply kiya hai")
    assert "interview" in job_request("update tcs to interview")
    assert "rejected" in job_request("Infosys status rejected")

    everything = job_request("show my applications")
    assert "(3)" in everything and "TCS (data analyst): interview" in everything
    pending = job_request("which applications are pending?")
    assert "(2)" in pending and "Infosys" not in pending

    assert "Deleted" in job_request("delete application wipro")
    assert "Wipro" not in job_request("my applications")


def test_other_sentences_are_ignored():
    for text in ("how do applications work", "write a mail about my application",
                 "update Google to interview", "what are my tasks", "I applied sunscreen"):
        assert job_request(text) is None


def test_chat_does_not_call_the_ai(monkeypatch):
    async def no_ai(*args, **kwargs):
        raise AssertionError("the AI was called")

    monkeypatch.setattr(main, "generate_response", no_ai)
    result = TestClient(main.app).post("/api/chat", json={"message": "applied to TCS"}).json()
    assert result["provider"] == "jobs"
