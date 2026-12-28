"""coupons and referrals

Revision ID: 3b7d90e4a215
Revises: 8f2a6c1d9e47
"""
import sqlalchemy as sa
from alembic import op

revision = '3b7d90e4a215'
down_revision = '8f2a6c1d9e47'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # The default is worked out for each row, so every existing patient gets their own code.
    op.add_column('users', sa.Column('referral_code', sa.String(length=12), nullable=False,
                                     server_default=sa.text("upper(substr(md5(random()::text), 1, 10))")))
    op.create_unique_constraint('users_referral_code_key', 'users', ['referral_code'])
    op.add_column('users', sa.Column('referred_by', sa.Uuid(), nullable=True))
    op.create_foreign_key('users_referred_by_fkey', 'users', 'users', ['referred_by'], ['id'], ondelete='SET NULL')
    op.create_index(op.f('ix_users_referred_by'), 'users', ['referred_by'], unique=False)
    op.add_column('users', sa.Column('referral_rewarded_at', sa.DateTime(timezone=True), nullable=True))

    op.create_table('coupons',
    sa.Column('id', sa.Uuid(), nullable=False),
    sa.Column('code', sa.String(length=20), nullable=False),
    sa.Column('description', sa.String(length=200), nullable=False),
    sa.Column('discount_type', sa.Enum('PERCENT', 'FLAT', name='discounttype', native_enum=False, length=20),
              nullable=False),
    sa.Column('value', sa.Integer(), nullable=False),
    sa.Column('max_discount', sa.Integer(), nullable=True),
    sa.Column('kinds', sa.ARRAY(sa.String(length=20)), nullable=False),
    sa.Column('starts_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('ends_at', sa.DateTime(timezone=True), nullable=True),
    sa.Column('max_uses', sa.Integer(), nullable=True),
    sa.Column('per_user_limit', sa.Integer(), nullable=False),
    sa.Column('user_id', sa.Uuid(), nullable=True),
    sa.Column('active', sa.Boolean(), nullable=False),
    sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
    sa.ForeignKeyConstraint(['user_id'], ['users.id'], ondelete='CASCADE'),
    sa.PrimaryKeyConstraint('id'),
    sa.UniqueConstraint('code')
    )
    op.create_index(op.f('ix_coupons_user_id'), 'coupons', ['user_id'], unique=False)

    op.add_column('service_requests', sa.Column('coupon_id', sa.Uuid(), nullable=True))
    op.add_column('service_requests', sa.Column('coupon_code', sa.String(length=20), nullable=False,
                                                server_default=''))
    op.add_column('service_requests', sa.Column('discount', sa.String(length=80), nullable=False, server_default=''))
    op.create_foreign_key('service_requests_coupon_id_fkey', 'service_requests', 'coupons', ['coupon_id'], ['id'],
                          ondelete='SET NULL')
    op.create_index(op.f('ix_service_requests_coupon_id'), 'service_requests', ['coupon_id'], unique=False)


def downgrade() -> None:
    op.drop_index(op.f('ix_service_requests_coupon_id'), table_name='service_requests')
    op.drop_constraint('service_requests_coupon_id_fkey', 'service_requests', type_='foreignkey')
    op.drop_column('service_requests', 'discount')
    op.drop_column('service_requests', 'coupon_code')
    op.drop_column('service_requests', 'coupon_id')
    op.drop_index(op.f('ix_coupons_user_id'), table_name='coupons')
    op.drop_table('coupons')
    op.drop_column('users', 'referral_rewarded_at')
    op.drop_index(op.f('ix_users_referred_by'), table_name='users')
    op.drop_constraint('users_referred_by_fkey', 'users', type_='foreignkey')
    op.drop_column('users', 'referred_by')
    op.drop_constraint('users_referral_code_key', 'users', type_='unique')
    op.drop_column('users', 'referral_code')
