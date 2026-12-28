"""home banner

Revision ID: 5c1e8a72f360
Revises: 3b7d90e4a215
"""
import sqlalchemy as sa
from alembic import op

revision = '5c1e8a72f360'
down_revision = '3b7d90e4a215'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table('banners',
    sa.Column('id', sa.Integer(), autoincrement=False, nullable=False),
    sa.Column('tag', sa.String(length=40), nullable=False),
    sa.Column('note', sa.String(length=40), nullable=False),
    sa.Column('title', sa.String(length=80), nullable=False),
    sa.Column('body', sa.String(length=300), nullable=False),
    sa.Column('active', sa.Boolean(), nullable=False),
    sa.PrimaryKeyConstraint('id')
    )


def downgrade() -> None:
    op.drop_table('banners')
