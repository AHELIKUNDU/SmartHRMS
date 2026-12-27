"""automatic clock-out"""
from alembic import op
import sqlalchemy as sa

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("attendance_sessions", sa.Column("deadline", sa.DateTime(timezone=True)))
    op.add_column("attendance_sessions", sa.Column("pending_reason", sa.String(50)))
    op.create_table(
        "approved_times",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("employee_id", sa.Integer(), sa.ForeignKey("employees.id"), nullable=False),
        sa.Column("kind", sa.String(10), nullable=False),
        sa.Column("start_time", sa.DateTime(timezone=True), nullable=False),
        sa.Column("end_time", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade():
    op.drop_table("approved_times")
    op.drop_column("attendance_sessions", "pending_reason")
    op.drop_column("attendance_sessions", "deadline")
