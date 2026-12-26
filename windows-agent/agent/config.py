import os
from pathlib import Path

API_URL = os.getenv("HRMS_API_URL", "http://127.0.0.1:8001/api/v1")
HEARTBEAT_SECONDS = 30
# Kept outside the project so the token never goes into Git
STATE_FILE = Path(os.environ["APPDATA"]) / "SmartHRMS" / "device.json"