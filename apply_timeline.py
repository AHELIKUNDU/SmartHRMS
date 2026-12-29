from pathlib import Path

path = Path("frontend/src/EmployeeHub.jsx")
text = path.read_text(encoding="utf-8-sig")
timeline = "<Timeline sessions={sessions} now={now} />"
changes = [
    ('import BreakCard from "./BreakCard.jsx";', 'import Timeline from "./Timeline.jsx";'),
    ('<div className="lg:col-span-12">{hero}</div>',
     '<div className="lg:col-span-12">{hero}</div>\n        <div className="lg:col-span-12">' + timeline + '</div>'),
    ("{hero}<BreakCard />", "{hero}" + timeline),
]
if "Timeline.jsx" in text:
    raise SystemExit("Already applied")
for old, new in changes:
    if old not in text:
        raise SystemExit("Nothing changed. Could not find: " + old)
    text = text.replace(old, new, 1)
path.write_text(text, encoding="utf-8")
print("Timeline added")
