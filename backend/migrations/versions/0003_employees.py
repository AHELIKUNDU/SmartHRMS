"""create employees"""
from alembic import op
import sqlalchemy as sa

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "employees",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False, unique=True),
        sa.Column("employee_code", sa.String(20), unique=True),
        sa.Column("full_name", sa.String(100), nullable=False),
        sa.Column("designation", sa.String(100), nullable=False),
        sa.Column("department_id", sa.Integer(), sa.ForeignKey("departments.id"), nullable=False),
        sa.Column("manager_id", sa.Integer(), sa.ForeignKey("employees.id")),
    )


def downgrade():
    op.drop_table("employees")
