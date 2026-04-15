from __future__ import annotations

import uuid
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, distinct
from sqlalchemy.orm import Session

from app.db.base import get_db
from app.db.models import PracticeRecord, PracticeSession, Question, QuestionBank, ReviewQueue, WrongBook

router = APIRouter()


@router.get("/stats/overview")
def get_overview(user_id: str = Query(...), db: Session = Depends(get_db)):
    try:
        user_uuid = uuid.UUID(user_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="无效的用户 ID")

    # Total question banks (not deleted)
    bank_count = db.query(func.count(QuestionBank.id)).filter(
        QuestionBank.is_deleted.is_(False)
    ).scalar() or 0

    # Total questions answered by user
    answered_count = (
        db.query(func.count(PracticeRecord.id))
        .join(PracticeSession, PracticeRecord.session_id == PracticeSession.id)
        .filter(PracticeSession.user_id == user_uuid)
        .scalar()
    ) or 0

    # Correct count
    correct_count = (
        db.query(func.count(PracticeRecord.id))
        .join(PracticeSession, PracticeRecord.session_id == PracticeSession.id)
        .filter(PracticeSession.user_id == user_uuid, PracticeRecord.is_correct.is_(True))
        .scalar()
    ) or 0

    accuracy = round(correct_count / answered_count * 100, 1) if answered_count > 0 else 0

    # Consecutive practice days (count backwards from today)
    today = datetime.utcnow().date()
    practice_dates = (
        db.query(distinct(func.date(PracticeRecord.answered_at)))
        .join(PracticeSession, PracticeRecord.session_id == PracticeSession.id)
        .filter(PracticeSession.user_id == user_uuid)
        .all()
    )
    date_set = {row[0] for row in practice_dates if row[0]}
    streak = 0
    check_date = today
    while check_date in date_set:
        streak += 1
        check_date -= timedelta(days=1)

    # Wrong book count
    wrong_count = (
        db.query(func.count(WrongBook.id))
        .filter(WrongBook.user_id == user_uuid, WrongBook.is_mastered.is_(False))
        .scalar()
    ) or 0

    review_queue_count = (
        db.query(func.count(ReviewQueue.id))
        .filter(ReviewQueue.user_id == user_uuid)
        .scalar()
    ) or 0

    # Total questions in active banks
    total_questions = (
        db.query(func.count(Question.id))
        .join(QuestionBank, Question.bank_id == QuestionBank.id)
        .filter(QuestionBank.is_deleted.is_(False))
        .scalar()
    ) or 0

    return {
        "bank_count": bank_count,
        "answered_count": answered_count,
        "correct_count": correct_count,
        "accuracy": accuracy,
        "streak_days": streak,
        "wrong_count": wrong_count,
        "review_queue_count": review_queue_count,
        "total_questions": total_questions,
    }
