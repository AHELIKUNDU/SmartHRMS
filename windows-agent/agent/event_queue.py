import json

from agent.config import STATE_FILE

QUEUE_FILE = STATE_FILE.with_name("queue.json")


def load() -> list:
    try:
        return json.loads(QUEUE_FILE.read_text())
    except (FileNotFoundError, json.JSONDecodeError):
        return []


def save(events: list):
    QUEUE_FILE.write_text(json.dumps(events))