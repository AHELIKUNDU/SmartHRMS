import ctypes
import json
import logging
import platform
import sys
import threading
import time
import uuid
from datetime import datetime, timezone
from getpass import getpass

import requests

from agent import event_queue, power_monitor
from agent.config import API_URL, HEARTBEAT_SECONDS, IDLE_SECONDS, STATE_FILE
from agent.input_monitor import idle_seconds

STATE_FILE.parent.mkdir(parents=True, exist_ok=True)
handlers = [logging.FileHandler(STATE_FILE.with_name("agent.log"), encoding="utf-8")]
if sys.stderr:  # pythonw, used at startup, has no console
    handlers.append(logging.StreamHandler())
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s",
                    handlers=handlers)
lock = threading.RLock()


def register() -> dict:
    email = input("Employee email: ")
    password = getpass("App password: ")
    login = requests.post(f"{API_URL}/auth/login",
                          data={"username": email, "password": password}, timeout=10)
    login.raise_for_status()
    uid = str(uuid.uuid4())
    response = requests.post(
        f"{API_URL}/devices/register",
        json={"device_uid": uid, "name": platform.node() or "Laptop"},
        headers={"Authorization": f"Bearer {login.json()['access_token']}"},
        timeout=10)
    response.raise_for_status()
    state = {"device_uid": uid, "token": response.json()["device_token"]}
    STATE_FILE.parent.mkdir(parents=True, exist_ok=True)
    STATE_FILE.write_text(json.dumps(state))
    return state


def post(path, state, body=None):
    return requests.post(f"{API_URL}/devices/{path}", json=body,
                         headers={"X-Device-Token": state["token"]}, timeout=3)


def popup(text):
    # topmost warning box, on its own thread so the agent keeps running
    threading.Thread(target=ctypes.windll.user32.MessageBoxW,
                     args=(None, text, "SmartHRMS", 0x11030), daemon=True).start()


def add_event(kind):
    with lock:
        queue = event_queue.load()
        queue.append({"event_uid": str(uuid.uuid4()), "event_type": kind,
                      "event_time": datetime.now(timezone.utc).isoformat(),
                      "idle_seconds": idle_seconds()})
        event_queue.save(queue)
    logging.info(kind)


def flush(state):
    with lock:
        queue = event_queue.load()
        try:
            while queue:
                response = post("events", state, queue[0])
                if response.status_code not in (400, 422):
                    response.raise_for_status()
                    left = response.json().get("warn_seconds")
                    if left:
                        popup(f"No activity detected. You will be clocked out in about "
                              f"{left} seconds. Move the mouse or click OK to stay clocked in.")
                queue.pop(0)
                event_queue.save(queue)
        except requests.RequestException as error:
            logging.warning("Event kept for retry: %s", error)


def main():
    kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
    mutex = kernel32.CreateMutexW(None, False, "SmartHRMSAgentSingle")
    if ctypes.get_last_error() == 183:  # already running
        logging.warning("The agent is already running")
        return
    if not STATE_FILE.exists() and not sys.stdin:
        popup("Run 'python -m agent.main' once to register this laptop.")
        time.sleep(30)
        return
    state = json.loads(STATE_FILE.read_text()) if STATE_FILE.exists() else register()

    def on_power_event(kind):
        add_event(kind)
        flush(state)

    power_monitor.start(on_power_event)
    idle_reported = False
    next_send = 0
    while True:
        if (idle_seconds() >= IDLE_SECONDS) != idle_reported:
            idle_reported = not idle_reported
            add_event("INACTIVITY_STARTED" if idle_reported else "ACTIVITY_RESUMED")
            next_send = 0
        if time.monotonic() >= next_send:
            next_send = time.monotonic() + HEARTBEAT_SECONDS
            try:
                response = post("heartbeat", state)
                if response.status_code == 401:
                    logging.error("Device rejected. Delete %s and run again.", STATE_FILE)
                    return
                response.raise_for_status()
                logging.info("Heartbeat sent")
                flush(state)
            except requests.RequestException as error:
                logging.warning("Send failed: %s", error)
        time.sleep(5)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        logging.info("Agent stopped")
