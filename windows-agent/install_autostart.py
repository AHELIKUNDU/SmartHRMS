"""Run once: python install_autostart.py   (add 'remove' to undo)"""
import os
import sys
from pathlib import Path

folder = Path(__file__).resolve().parent
shortcut = (Path(os.environ["APPDATA"]) / "Microsoft" / "Windows" / "Start Menu"
            / "Programs" / "Startup" / "SmartHRMSAgent.vbs")

if "remove" in sys.argv:
    shortcut.unlink(missing_ok=True)
    print("Autostart removed")
else:
    python = folder / "venv" / "Scripts" / "pythonw.exe"
    if not python.exists():
        raise SystemExit("Create the venv and install requirements first")
    shortcut.write_text(
        'Set shell = CreateObject("WScript.Shell")\n'
        f'shell.CurrentDirectory = "{folder}"\n'
        f'shell.Run """{python}"" -m agent.main", 0, False\n', encoding="utf-16")
    print("The agent will now start when you sign in")
