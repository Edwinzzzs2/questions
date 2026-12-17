from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.base import get_db
from app.db.models import Question, QuestionBank
from app.repositories.question_deletion import delete_questions

router = APIRouter(prefix="/question-banks")


@router.get("")
def list_question_banks(db: Session = Depends(get_db)):
    banks = (
        db.query(QuestionBank.id, QuestionBank.name, func.count(Question.id))
        .outerjoin(Question, Question.bank_id == QuestionBank.id)
        .filter(QuestionBank.is_deleted.is_(False))
        .group_by(QuestionBank.id, QuestionBank.name, QuestionBank.created_at)
        .order_by(QuestionBank.created_at.desc(), QuestionBank.id)
        .all()
    )
    return [{"id": str(bank_id), "name": name, "total_questions": count} for bank_id, name, count in banks]


@router.get("/{bank_id}/questions")
def list_bank_questions(bank_id: uuid.UUID, db: Session = Depends(get_db)):
    bank = db.query(QuestionBank).filter(
        QuestionBank.id == bank_id, QuestionBank.is_deleted.is_(False)
    ).first()
    if bank is None:
        raise HTTPException(status_code=404, detail="试卷不存在")

    questions = db.query(Question).filter(Question.bank_id == bank_id).order_by(
        Question.created_at, Question.id
    ).all()
    return [
        {
            "id": str(question.id),
            "type": question.type,
            "content": question.content,
            "options": question.options or [],
            "answer": question.answer or "",
            "analysis": question.analysis or "",
        }
        for question in questions
    ]


@router.delete("/{bank_id}/questions/{question_id}")
def delete_bank_question(bank_id: uuid.UUID, question_id: uuid.UUID, db: Session = Depends(get_db)):
    question_exists = db.query(Question.id).join(QuestionBank).filter(
        Question.id == question_id,
        Question.bank_id == bank_id,
        QuestionBank.is_deleted.is_(False),
    ).first()
    if question_exists is None or not delete_questions(db, {question_id}):
        raise HTTPException(status_code=404, detail="该试卷中没有这道题")
    db.commit()
    return {"success": True}
