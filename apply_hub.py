"""Adds the new employee home screen. Safe to run more than once."""
import re
from pathlib import Path

root = Path(__file__).parent
backend = root / "backend"
main = backend / "app/main.py"
models = backend / "app/models/__init__.py"
app = root / "frontend/src/App.jsx"
versions = backend / "migrations/versions"


def read(path):
    return path.read_text(encoding="utf-8-sig")


def write(path, text):
    path.write_text(text, encoding="utf-8")


missing = [n for n in ("orbit", "breaks", "profile") if not re.search(rf"\b{n}\.router", read(main))]
if missing:
    raise SystemExit(f"Install these first: {', '.join(missing)}. Nothing changed.")
text = read(app)
if "<Shell user" not in text:
    if "<Orbit user={user} />" not in text:
        raise SystemExit("Orbit not found in App.jsx. Nothing changed; send me App.jsx.")
    text = text.replace("<Orbit user={user} />", '<Shell user={user} />\n'
        '      {["super_admin", "hr_admin"].includes(user.role) && <Announcements />}', 1)
    text = text.replace('import Orbit from "./Orbit.jsx";',
        'import Announcements from "./Announcements.jsx";\nimport Shell from "./Shell.jsx";', 1)

migration = versions / "employee_hub.py"
if not migration.exists():
    revisions, parents = set(), set()
    for file in versions.glob("*.py"):
        source = read(file)
        revisions.update(re.findall(r"^revision\b[^=]*=\s*[\"'](\w+)", source, re.M))
        for line in re.findall(r"^down_revision\b[^=]*=(.*)$", source, re.M):
            parents.update(re.findall(r"[\"'](\w+)[\"']", line))
    heads = revisions - parents
    if len(heads) != 1:
        raise SystemExit(f"Expected one migration head, found {heads}. Nothing changed.")
    write(migration, f'''"""announcements and work mode"""
from alembic import op
import sqlalchemy as sa

revision = "employee_hub"
down_revision = "{heads.pop()}"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "announcements",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("title", sa.String(120), nullable=False),
        sa.Column("body", sa.String(1000), nullable=False),
        sa.Column("posted_by", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_table(
        "work_modes",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("session_id", sa.Integer(), sa.ForeignKey("attendance_sessions.id"), nullable=False, unique=True),
        sa.Column("mode", sa.String(10), nullable=False),
    )


def downgrade():
    op.drop_table("work_modes")
    op.drop_table("announcements")
''')

write(app, text)
if "import Announcement" not in read(models):
    write(models, read(models).rstrip() + "\nfrom app.models.hub import Announcement, WorkMode\n")
if not re.search(r"\bhub\.router", read(main)):
    write(main, read(main).rstrip() + "\n\n\nfrom app.api.v1 import hub  # noqa: E402\n\n"
          'app.include_router(hub.router, prefix="/api/v1")\n')
print("Employee home added")
