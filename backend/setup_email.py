"""Run once: saves Gmail settings to .env and sends a test email."""
from getpass import getpass
from pathlib import Path

address = input("Gmail address that sends alerts: ").strip()
password = getpass("Gmail app password (16 letters, hidden): ").replace(" ", "")
env = Path(".env")
lines = [l for l in env.read_text().splitlines()
         if not l.startswith(("SMTP_USERNAME=", "SMTP_PASSWORD="))]
env.write_text("\n".join(lines + [f"SMTP_USERNAME={address}", f"SMTP_PASSWORD={password}"]) + "\n")

from app.services.notification_service import send_email  # reads the new .env

send_email(address, "SmartHRMS test", "Email is working.")
print("Test email sent to", address)
