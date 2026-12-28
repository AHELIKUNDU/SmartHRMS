"""Wires forgot password into the project. Safe to run more than once."""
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


keys = [line.split("=")[0].strip() for line in read(backend / ".env").splitlines()
        if "=" in line and not line.startswith("#")]
if not {"SMTP_USERNAME", "SMTP_PASSWORD"} <= set(keys):
    raise SystemExit(f"Email settings not found. Nothing changed. Send me these setting names: {keys}")

text = read(app)
if "ForgotPassword.jsx" not in text:
    form = re.search(r"<form onSubmit=\{login\}.*?</form>", text, re.S)
    if not form:
        raise SystemExit("Login form not found in App.jsx. Nothing changed; send me App.jsx.")
    text = (text[:form.start()] + "<>\n      " + form.group(0)
            + "\n      <ForgotPassword />\n      </>" + text[form.end():])
    text = 'import ForgotPassword from "./ForgotPassword.jsx";\n' + text

migration = versions / "password_resets.py"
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
    write(migration, f'''"""password resets"""
from alembic import op
import sqlalchemy as sa

revision = "password_resets"
down_revision = "{heads.pop()}"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "password_resets",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False, unique=True),
        sa.Column("code_hash", sa.String(64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade():
    op.drop_table("password_resets")
''')

write(app, text)

if "import PasswordReset" not in read(models):
    write(models, read(models).rstrip() + "\nfrom app.models.password_reset import PasswordReset\n")

if "password_reset.router" not in read(main):
    write(main, read(main).rstrip() + "\n\n\nfrom app.api.v1 import password_reset  # noqa: E402\n\n"
          'app.include_router(password_reset.router, prefix="/api/v1")\n')

print("Forgot password added")
