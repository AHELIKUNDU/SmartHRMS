"""profiles"""
from alembic import op
import sqlalchemy as sa

revision = "profiles"
down_revision = "job_roles"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "profiles",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False, unique=True),
        sa.Column("phone", sa.String(20), nullable=False),
        sa.Column("address", sa.String(255), nullable=False),
        sa.Column("emergency_contact", sa.String(100), nullable=False),
    )


def downgrade():
    op.drop_table("profiles")
