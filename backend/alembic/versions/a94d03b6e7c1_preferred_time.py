"""preferred time

Revision ID: a94d03b6e7c1
Revises: 5c1e8a72f360
"""
import sqlalchemy as sa
from alembic import op

revision = 'a94d03b6e7c1'
down_revision = '5c1e8a72f360'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('service_requests', sa.Column('preferred_at', sa.DateTime(timezone=True), nullable=True))


def downgrade() -> None:
    op.drop_column('service_requests', 'preferred_at')
