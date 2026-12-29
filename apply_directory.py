"""Adds the employee directory. Safe to run more than once."""
import re
from pathlib import Path

backend = Path(__file__).parent / "backend"
main = backend / "app/main.py"
models = backend / "app/models/__init__.py"
versions = backend / "migrations/versions"


def read(path):
    return path.read_text(encoding="utf-8-sig")


migration = versions / "employee_records.py"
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
    migration.write_text(f'''"""employee records"""
from alembic import op
import sqlalchemy as sa

revision = "employee_records"
down_revision = "{heads.pop()}"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "employee_records",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("employee_id", sa.Integer(), sa.ForeignKey("employees.id"), nullable=False, unique=True),
        sa.Column("shift", sa.String(20), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("checklist", sa.String(500), nullable=False),
    )


def downgrade():
    op.drop_table("employee_records")
''', encoding="utf-8")

if "import EmployeeRecord" not in read(models):
    models.write_text(read(models).rstrip()
                      + "\nfrom app.models.employee_record import EmployeeRecord\n", encoding="utf-8")

if not re.search(r"\bdirectory\.router", read(main)):
    main.write_text(read(main).rstrip() + "\n\n\nfrom app.api.v1 import directory  # noqa: E402\n\n"
                    'app.include_router(directory.router, prefix="/api/v1")\n', encoding="utf-8")
print("Directory added")
