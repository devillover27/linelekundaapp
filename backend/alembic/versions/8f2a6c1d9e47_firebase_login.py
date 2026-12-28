"""firebase login

Revision ID: 8f2a6c1d9e47
Revises: c731024639f1
"""
import sqlalchemy as sa
from alembic import op

revision = '8f2a6c1d9e47'
down_revision = 'c731024639f1'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column('users', sa.Column('firebase_uid', sa.String(length=128), nullable=True))
    op.create_unique_constraint('users_firebase_uid_key', 'users', ['firebase_uid'])
    op.alter_column('users', 'email', existing_type=sa.String(length=254), nullable=True)
    op.drop_table('otp_codes')


def downgrade() -> None:
    op.create_table('otp_codes',
    sa.Column('id', sa.Uuid(), nullable=False),
    sa.Column('email', sa.String(length=254), nullable=False),
    sa.Column('ip', sa.String(length=64), nullable=False),
    sa.Column('code_hash', sa.String(length=64), nullable=False),
    sa.Column('attempts', sa.Integer(), nullable=False),
    sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
    sa.Column('used_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.PrimaryKeyConstraint('id')
    )
    op.create_index(op.f('ix_otp_codes_email'), 'otp_codes', ['email'], unique=False)
    op.create_index(op.f('ix_otp_codes_ip'), 'otp_codes', ['ip'], unique=False)
    # Stops here if phone-only patients exist, rather than deleting them.
    op.alter_column('users', 'email', existing_type=sa.String(length=254), nullable=False)
    op.drop_constraint('users_firebase_uid_key', 'users', type_='unique')
    op.drop_column('users', 'firebase_uid')
