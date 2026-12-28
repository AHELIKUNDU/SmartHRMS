"""Wires job roles and insights into the project. Safe to run more than once."""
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


if "</header>" not in read(app):
    raise SystemExit("No </header> in App.jsx. Nothing changed; send me App.jsx.")

migration = versions / "job_roles.py"
if not migration.exists():
    revisions, parents = set(), set()
    for file in versions.glob("*.py"):
        text = read(file)
        revisions.update(re.findall(r"^revision\b[^=]*=\s*[\"'](\w+)", text, re.M))
        for line in re.findall(r"^down_revision\b[^=]*=(.*)$", text, re.M):
            parents.update(re.findall(r"[\"'](\w+)[\"']", line))
    heads = revisions - parents
    if len(heads) != 1:
        raise SystemExit(f"Expected one migration head, found {heads}. Nothing changed.")
    write(migration, f'''"""job roles"""
from alembic import op
import sqlalchemy as sa

revision = "job_roles"
down_revision = "{heads.pop()}"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "job_roles",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("employee_id", sa.Integer(), sa.ForeignKey("employees.id"), nullable=False, unique=True),
        sa.Column("title", sa.String(80), nullable=False),
    )


def downgrade():
    op.drop_table("job_roles")
''')

if "import JobRole" not in read(models):
    write(models, read(models).rstrip() + "\nfrom app.models.job_role import JobRole\n")

if "workforce.router" not in read(main):
    write(main, read(main).rstrip() + "\n\n\nfrom app.api.v1 import workforce  # noqa: E402\n\n"
          'app.include_router(workforce.router, prefix="/api/v1")\n')

text = read(app)
if "Insights.jsx" not in text:
    text = text.replace("</header>", '</header>\n'
        '      {["super_admin", "hr_admin"].includes(user.role) && <JobRoles />}\n'
        '      {user.role !== "employee" && <Insights />}', 1)
    write(app, 'import Insights from "./Insights.jsx";\nimport JobRoles from "./JobRoles.jsx";\n' + text)

print("Job roles and insights added")
