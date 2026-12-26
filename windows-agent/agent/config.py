import os
from pathlib import Path

API_URL = os.getenv("HRMS_API_URL", "http://127.0.0.1:8001/api/v1")
HEARTBEAT_SECONDS = 30
# Kept outside the project so the token never goes into Git
STATE_FILE = Path(os.environ["APPDATA"]) / "SmartHRMS" / "device.json"
IDLE_SECONDS = int(os.getenv("HRMS_IDLE_SECONDS", "60"))  # TEMP: change back to 600
