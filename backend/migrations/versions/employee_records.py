"""employee records"""
from alembic import op
import sqlalchemy as sa

revision = "employee_records"
down_revision = "f851cdfb71ac"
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
