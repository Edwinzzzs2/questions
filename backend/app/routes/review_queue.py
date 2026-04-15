from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db.base import get_db
from app.db.models import PracticeRecord, Question, QuestionBank, ReviewQueue, UserProgress, WrongBook

router = APIRouter()


class ReviewQueueMutationRequest(BaseModel):
    user_id: str
    question_id: str


class ReviewQueueDeleteAllRequest(BaseModel):
    user_id: str


def _parse_uuid(raw_value: str, field_label: str) -> uuid.UUID:
    try:
        return uuid.UUID(raw_value)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=f"无效的{field_label}") from exc


def _cleanup_user_progress(db: Session, deleted_question_ids: set[uuid.UUID]) -> None:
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

        if progress.progress_type in {"wrong_book_memory", "wrong_book_practice"}:
            progress.current_index = 0
            progress.updated_at = datetime.utcnow()


def _recount_banks(db: Session, bank_ids: set[uuid.UUID]) -> None:
    if not bank_ids:
        return

    for bank in db.query(QuestionBank).filter(QuestionBank.id.in_(bank_ids)).all():
        bank.total_questions = (
            db.query(Question).filter(Question.bank_id == bank.id).count()
        )


@router.get("/review-queue")
def get_review_queue(user_id: str, db: Session = Depends(get_db)):
    user_uuid = _parse_uuid(user_id, "用户 ID")

    results = (
        db.query(ReviewQueue, Question, WrongBook)
        .join(Question, ReviewQueue.question_id == Question.id)
        .outerjoin(
            WrongBook,
            (WrongBook.question_id == Question.id) & (WrongBook.user_id == user_uuid),
        )
        .filter(ReviewQueue.user_id == user_uuid)
        .order_by(ReviewQueue.created_at.desc())
        .all()
    )

    items: list[dict[str, Any]] = []
    for queue_item, question, wrong_book in results:
        items.append(
            {
                "id": str(queue_item.id),
                "question_id": str(question.id),
                "type": question.type,
                "content": question.content,
                "options": question.options or [],
                "answer": question.answer or "",
                "analysis": question.analysis or "",
                "bank_id": str(question.bank_id),
                "created_at": queue_item.created_at.isoformat() if queue_item.created_at else "",
                "wrong_count": wrong_book.wrong_count if wrong_book else 0,
                "in_wrong_book": bool(wrong_book and not wrong_book.is_mastered),
            }
        )

    return {"total": len(items), "items": items}


@router.post("/review-queue/add")
def add_to_review_queue(req: ReviewQueueMutationRequest, db: Session = Depends(get_db)):
    user_uuid = _parse_uuid(req.user_id, "用户 ID")
    question_uuid = _parse_uuid(req.question_id, "题目 ID")

    question = db.query(Question).filter(Question.id == question_uuid).first()
    if not question:
        raise HTTPException(status_code=404, detail="题目不存在")

    existing = (
        db.query(ReviewQueue)
        .filter(ReviewQueue.user_id == user_uuid, ReviewQueue.question_id == question_uuid)
        .first()
    )
    if existing:
        return {"success": True, "already_exists": True}

    queue_item = ReviewQueue(
        id=uuid.uuid4(),
        user_id=user_uuid,
        question_id=question_uuid,
        created_at=datetime.utcnow(),
    )
    db.add(queue_item)
    db.commit()
    return {"success": True, "already_exists": False}


@router.post("/review-queue/remove")
def remove_from_review_queue(req: ReviewQueueMutationRequest, db: Session = Depends(get_db)):
    user_uuid = _parse_uuid(req.user_id, "用户 ID")
    question_uuid = _parse_uuid(req.question_id, "题目 ID")

    entry = (
        db.query(ReviewQueue)
        .filter(ReviewQueue.user_id == user_uuid, ReviewQueue.question_id == question_uuid)
        .first()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="待整理记录不存在")

    db.delete(entry)
    db.commit()
    return {"success": True}


@router.post("/review-queue/delete-all")
def delete_all_review_queue_questions(
    req: ReviewQueueDeleteAllRequest,
    db: Session = Depends(get_db),
):
    user_uuid = _parse_uuid(req.user_id, "用户 ID")

    queue_items = db.query(ReviewQueue).filter(ReviewQueue.user_id == user_uuid).all()
    question_ids = {queue_item.question_id for queue_item in queue_items}

    if not question_ids:
        return {"success": True, "deleted_count": 0}

    bank_ids = {
        bank_id
        for bank_id, in db.query(Question.bank_id).filter(Question.id.in_(question_ids)).all()
        if bank_id
    }

    db.query(PracticeRecord).filter(PracticeRecord.question_id.in_(question_ids)).delete(
        synchronize_session=False
    )
    db.query(WrongBook).filter(WrongBook.question_id.in_(question_ids)).delete(
        synchronize_session=False
    )
    db.query(ReviewQueue).filter(ReviewQueue.question_id.in_(question_ids)).delete(
        synchronize_session=False
    )
    db.query(Question).filter(Question.id.in_(question_ids)).delete(synchronize_session=False)

    _cleanup_user_progress(db, question_ids)
    _recount_banks(db, bank_ids)

    db.commit()
    return {"success": True, "deleted_count": len(question_ids)}
