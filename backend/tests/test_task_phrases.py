from services.task_phrases import extract_task_request


def test_task_phrases_are_recognised():
    assert extract_task_request("add task study DBMS") == "study DBMS"
    assert extract_task_request("Add a task: study DBMS.") == "study DBMS"
    assert extract_task_request("add a new task to study DBMS") == "study DBMS"
    assert extract_task_request("/task study DBMS") == "study DBMS"


def test_normal_messages_are_ignored():
    assert extract_task_request("how do I add tasks in Jira?") is None
    assert extract_task_request("add taskbar icons") is None
    assert extract_task_request("add task") is None