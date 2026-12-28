"""merge heads"""
from alembic import op
import sqlalchemy as sa

revision = 'f851cdfb71ac'
down_revision = ('0011', 'password_resets')
branch_labels = None
depends_on = None


def upgrade():
    pass


def downgrade():
    pass
