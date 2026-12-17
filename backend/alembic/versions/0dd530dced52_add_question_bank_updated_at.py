"""Track the most recent question bank change."""

import sqlalchemy as sa
from alembic import op

revision = "0dd530dced52"
down_revision = "9e44d9e0b7c1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("question_banks", sa.Column("updated_at", sa.DateTime(), nullable=True))
    op.execute(
        """
        UPDATE question_banks
        SET updated_at = COALESCE(
            (SELECT MAX(questions.created_at)
             FROM questions
             WHERE questions.bank_id = question_banks.id),
            question_banks.created_at
        )
        """
    )


def downgrade() -> None:
    op.drop_column("question_banks", "updated_at")
