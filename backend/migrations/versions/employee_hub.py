"""announcements and work mode"""
from alembic import op
import sqlalchemy as sa

revision = "employee_hub"
down_revision = "employee_records"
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
