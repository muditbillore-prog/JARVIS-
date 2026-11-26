import database


def test_create_and_list_conversation():
    conversation = database.create_conversation("hello")

    items = database.list_conversations()

    assert [item["id"] for item in items] == [conversation["id"]]
    assert items[0]["title"] == "hello"


def test_messages_are_saved_in_order():
    conversation = database.create_conversation("chat")

    database.add_message(conversation["id"], "user", "hi")
    database.add_message(conversation["id"], "assistant", "hello")

    messages = database.get_messages(conversation["id"])

    assert [m["role"] for m in messages] == ["user", "assistant"]
    assert [m["content"] for m in messages] == ["hi", "hello"]


def test_conversation_exists():
    conversation = database.create_conversation("chat")

    assert database.conversation_exists(conversation["id"]) is True
    assert database.conversation_exists("missing-id") is False


def test_deleting_a_conversation_removes_its_messages():
    conversation = database.create_conversation("chat")
    database.add_message(conversation["id"], "user", "hi")

    database.delete_conversation(conversation["id"])

    assert database.conversation_exists(conversation["id"]) is False
    assert database.get_messages(conversation["id"]) == []