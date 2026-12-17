from __future__ import annotations

import random
import uuid
from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.base import get_db
from app.db.models import PracticeRecord, PracticeSession, Question, QuestionBank, WrongBook

router = APIRouter()


class PracticeQuestionCounts(BaseModel):
    single_choice: int = Field(ge=0, strict=True)
    multiple_choice: int = Field(ge=0, strict=True)
    short_answer: int = Field(ge=0, strict=True)


class StartPracticeRequest(BaseModel):
    user_id: str
    count: int = 10
    bank_ids: list[str] | None = None
    question_counts: PracticeQuestionCounts | None = None


class SubmitAnswerRequest(BaseModel):
    session_id: str
    question_id: str
    user_answer: str
    user_id: str


class FinishSessionRequest(BaseModel):
    session_id: str


@router.post("/practice/start")
def start_practice(req: StartPracticeRequest, db: Session = Depends(get_db)):
    try:
        user_uuid = uuid.UUID(req.user_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="无效的用户 ID")

    query = db.query(Question)
    bank_uuids = None
    if req.bank_ids:
        bank_uuids = [uuid.UUID(bid) for bid in req.bank_ids]
        query = query.filter(Question.bank_id.in_(bank_uuids))

    if req.question_counts is None:
        questions = query.order_by(func.random()).limit(req.count).all()
    else:
        counts = req.question_counts
        if req.count <= 0 or sum(counts.model_dump().values()) != req.count:
            raise HTTPException(status_code=400, detail="各题型数量之和必须等于练习总题数")

        active_questions = query.join(QuestionBank).filter(QuestionBank.is_deleted.is_(False))
        questions = []
        for label, types, count in (
            ("单选题", ("single_choice", "single"), counts.single_choice),
            ("多选题", ("multiple_choice", "multiple"), counts.multiple_choice),
            ("问答题", ("short_answer",), counts.short_answer),
        ):
            if count == 0:
                continue
            selected = active_questions.filter(Question.type.in_(types)).order_by(func.random()).limit(count).all()
            if len(selected) < count:
                raise HTTPException(
                    status_code=409,
                    detail=f"{label}不足：需要 {count} 道，当前可用 {len(selected)} 道。请调整比例或总题数。",
                )
            questions.extend(selected)
        random.shuffle(questions)
    if not questions:
        raise HTTPException(status_code=404, detail="题库中没有可用题目")

    session = PracticeSession(
        id=uuid.uuid4(),
        user_id=user_uuid,
        mode="custom" if req.question_counts is not None else "random",
        source_bank_ids=bank_uuids,
        total_questions=len(questions),
        correct_count=0,
        started_at=datetime.utcnow(),
    )
    db.add(session)
    db.flush()

    question_list: list[dict[str, Any]] = []
    for q in questions:
        question_list.append({
            "id": str(q.id),
            "type": q.type,
            "content": q.content,
            "options": q.options or [],
            "bank_id": str(q.bank_id),
        })

    db.commit()
    return {
        "session_id": str(session.id),
        "questions": question_list,
        "total": len(question_list),
    }


@router.post("/practice/submit")
def submit_answer(req: SubmitAnswerRequest, db: Session = Depends(get_db)):
    try:
        session_uuid = uuid.UUID(req.session_id)
        question_uuid = uuid.UUID(req.question_id)
        user_uuid = uuid.UUID(req.user_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="无效的 ID")

    question = db.query(Question).filter(Question.id == question_uuid).first()
    if not question:
        raise HTTPException(status_code=404, detail="题目不存在")

    # Determine correctness
    correct_answer = (question.answer or "").strip().upper()
    user_answer = req.user_answer.strip().upper()

    if question.type in ("multiple_choice", "multiple"):
        correct_set = set(correct_answer.replace(",", "").replace(" ", ""))
        user_set = set(user_answer.replace(",", "").replace(" ", ""))
        is_correct = correct_set == user_set
    else:
        is_correct = user_answer == correct_answer

    record = PracticeRecord(
        id=uuid.uuid4(),
        session_id=session_uuid,
        question_id=question_uuid,
        user_answer=req.user_answer,
        is_correct=is_correct,
        answered_at=datetime.utcnow(),
    )
    db.add(record)

    # Update session correct count
    session = db.query(PracticeSession).filter(PracticeSession.id == session_uuid).first()
    if session and is_correct:
        session.correct_count = (session.correct_count or 0) + 1

    # Update wrong book if incorrect
    if not is_correct:
        existing = (
            db.query(WrongBook)
            .filter(WrongBook.user_id == user_uuid, WrongBook.question_id == question_uuid)
            .first()
        )
        if existing:
            existing.wrong_count = (existing.wrong_count or 0) + 1
            existing.last_wrong_at = datetime.utcnow()
            existing.is_mastered = False
        else:
            wrong = WrongBook(
                id=uuid.uuid4(),
                user_id=user_uuid,
                question_id=question_uuid,
                wrong_count=1,
                last_wrong_at=datetime.utcnow(),
                is_mastered=False,
            )
            db.add(wrong)

    db.commit()
    return {
        "is_correct": is_correct,
        "correct_answer": question.answer or "",
        "analysis": question.analysis or "",
        "user_answer": req.user_answer,
    }


@router.post("/practice/finish")
def finish_practice(req: FinishSessionRequest, db: Session = Depends(get_db)):
    try:
        session_uuid = uuid.UUID(req.session_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="无效的会话 ID")

    session = db.query(PracticeSession).filter(PracticeSession.id == session_uuid).first()
    if not session:
        raise HTTPException(status_code=404, detail="会话不存在")

    session.finished_at = datetime.utcnow()
    db.commit()
    return {
        "session_id": str(session.id),
        "total_questions": session.total_questions,
        "correct_count": session.correct_count,
        "finished_at": session.finished_at.isoformat() if session.finished_at else "",
    }


def _fetch_questions_by_type(q_type: str, db: Session) -> list[dict[str, Any]]:
    questions = (
        db.query(Question)
        .join(QuestionBank, Question.bank_id == QuestionBank.id)
        .filter(QuestionBank.is_deleted.is_(False), Question.type == q_type)
        .all()
    )
    
    question_list = []
    for q in questions:
        question_list.append({
            "id": str(q.id),
            "type": q.type,
            "content": q.content,
            "options": q.options or [],
            "answer": q.answer or "",
            "analysis": q.analysis or "",
            "bank_id": str(q.bank_id),
        })
    return question_list


@router.get("/questions/type/{q_type}")
def get_questions_by_type(q_type: str, db: Session = Depends(get_db)):
    return _fetch_questions_by_type(q_type, db)


@router.get("/short-answers")
def get_short_answers(db: Session = Depends(get_db)):
    return _fetch_questions_by_type("short_answer", db)
