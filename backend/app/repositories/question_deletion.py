from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy.orm import Session

from app.db.models import PracticeRecord, Question, QuestionBank, ReviewQueue, UserProgress, WrongBook


def _cleanup_user_progress(
    db: Session, deleted_question_ids: set[uuid.UUID], affected_users: set[uuid.UUID] | None
) -> None:
    deleted_question_id_strings = {str(question_id) for question_id in deleted_question_ids}

    progress_rows = db.query(UserProgress).all()
    for progress in progress_rows:
        question_ids = progress.question_ids if isinstance(progress.question_ids, list) else None
        if question_ids:
            filtered_question_ids = [
                question_id
                for question_id in question_ids
                if question_id not in deleted_question_id_strings
            ]
            if filtered_question_ids != question_ids:
                progress.question_ids = filtered_question_ids
                progress.current_index = min(
                    progress.current_index or 0,
                    max(0, len(filtered_question_ids) - 1),
                )
                progress.updated_at = datetime.utcnow()

        if (affected_users is None or progress.user_id in affected_users) and (
            progress.progress_type in {"wrong_book_memory", "wrong_book_practice"}
        ):
            progress.current_index = 0
            progress.updated_at = datetime.utcnow()


def _recount_banks(db: Session, bank_ids: set[uuid.UUID]) -> None:
    if not bank_ids:
        return

    updated_at = datetime.utcnow()
    for bank in db.query(QuestionBank).filter(QuestionBank.id.in_(bank_ids)).all():
        bank.total_questions = (
            db.query(Question).filter(Question.bank_id == bank.id).count()
        )
        bank.updated_at = updated_at


def delete_questions(
    db: Session, question_ids: set[uuid.UUID], *, reset_all_wrong_book_progress: bool = False
) -> int:
    bank_ids = {
        bank_id
        for bank_id, in db.query(Question.bank_id).filter(Question.id.in_(question_ids)).all()
    }
    if not bank_ids:
        return 0
    # Serialize changes to each bank's question count with imports and other deletions.
    db.query(QuestionBank).filter(QuestionBank.id.in_(bank_ids)).order_by(
        QuestionBank.id
    ).with_for_update().all()
    locked_questions = (
        db.query(Question.id, Question.bank_id)
        .filter(Question.id.in_(question_ids))
        .order_by(Question.id)
        .with_for_update()
        .all()
    )
    if not locked_questions:
        return 0
    question_ids = {question_id for question_id, _ in locked_questions}
    bank_ids = {bank_id for _, bank_id in locked_questions}
    affected_users = None
    if not reset_all_wrong_book_progress:
        affected_users = {
            user_id
            for user_id, in db.query(WrongBook.user_id).filter(
                WrongBook.question_id.in_(question_ids)
            ).distinct()
            if user_id is not None
        }

    for model in (PracticeRecord, WrongBook, ReviewQueue):
        db.query(model).filter(model.question_id.in_(question_ids)).delete(synchronize_session=False)
    deleted_count = db.query(Question).filter(Question.id.in_(question_ids)).delete(
        synchronize_session=False
    )
    if deleted_count:
        _cleanup_user_progress(db, question_ids, affected_users)
        _recount_banks(db, bank_ids)
    return deleted_count
