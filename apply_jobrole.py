import re
from pathlib import Path

src = Path("frontend/src")
BOX = re.compile(r"<input\b(?:(?!<input)[\s\S])*?/>")
changed = {}

for path in src.glob("*.jsx"):
    text = path.read_text(encoding="utf-8-sig")
    hits = []

    def swap(match):
        tag = match.group()
        if not re.search(r'placeholder="(Designation|Job role)"', tag, re.I):
            return tag
        hits.append(1)
        return "<JobRoleSelect" + tag[len("<input"):]

    new = BOX.sub(swap, text)
    if hits:
        changed[path] = 'import JobRoleSelect from "./JobRoleSelect.jsx";\n' + new

if not changed:
    raise SystemExit("Nothing changed. The Designation box was not found. Send me the Employees form file.")

app = src / "App.jsx"
text = changed.get(app, app.read_text(encoding="utf-8-sig"))
text, removed = re.subn(r'[ \t]*\{\["super_admin",\s*"hr_admin"\]\.includes\(user\.role\)\s*&&\s*<JobRoles\s*/>\}\r?\n?', "", text)
if removed:
    text = re.sub(r'import JobRoles from\s+"./JobRoles.jsx";\r?\n?', "", text)
    changed[app] = text

for path, new in changed.items():
    path.write_text(new, encoding="utf-8")
    print("Updated", path)
print("Manage designations button removed" if removed else "Could not find the Manage designations line")
