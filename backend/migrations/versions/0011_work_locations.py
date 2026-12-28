"""create work locations"""
from alembic import op
import sqlalchemy as sa

revision = "0011"
down_revision = "0010"
branch_labels = None
depends_on = None


def upgrade():
    c = sa.Column
    op.create_table(
        "work_locations",
        c("id", sa.Integer(), primary_key=True),
        c("employee_id", sa.Integer(), sa.ForeignKey("employees.id"), nullable=False),
        c("kind", sa.String(10), nullable=False), c("name", sa.String(100), nullable=False),
        c("latitude", sa.Float(), nullable=False), c("longitude", sa.Float(), nullable=False),
        c("radius_m", sa.Integer(), nullable=False),
        c("start_date", sa.Date()), c("end_date", sa.Date()),
        c("status", sa.String(10), nullable=False),
    )


def downgrade():
    op.drop_table("work_locations")
