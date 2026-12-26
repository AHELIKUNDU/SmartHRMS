import json
import logging
import platform
import time
import uuid
from getpass import getpass

import requests

from agent.config import API_URL, HEARTBEAT_SECONDS, STATE_FILE

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")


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


def main():
    state = json.loads(STATE_FILE.read_text()) if STATE_FILE.exists() else register()
    while True:
        try:
            response = requests.post(f"{API_URL}/devices/heartbeat",
                                     headers={"X-Device-Token": state["token"]}, timeout=10)
            if response.status_code == 401:
                logging.error("Device rejected. Delete %s and run again.", STATE_FILE)
                return
            response.raise_for_status()
            logging.info("Heartbeat sent")
        except requests.RequestException as error:
            logging.warning("Heartbeat failed: %s", error)
        time.sleep(HEARTBEAT_SECONDS)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        logging.info("Agent stopped")