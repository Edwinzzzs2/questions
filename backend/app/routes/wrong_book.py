from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.db.base import get_db
from app.db.models import (
    PracticeRecord,
    PracticeSession,
    Question,
    UserProgress,
    WrongBook,
)

router = APIRouter()


class MasterRequest(BaseModel):
    user_id: str
    question_id: str


class SaveProgressRequest(BaseModel):
    user_id: str
    progress_type: str  # "wrong_book_memory" or "wrong_book_practice"
    current_index: int
    question_ids: list[str] | None = None
    filter_type: str | None = None


class StartWrongPracticeRequest(BaseModel):
    user_id: str
    type: str | None = None  # question type filter
    count: int | None = None


@router.get("/wrong-book")
def get_wrong_book(
    user_id: str,
    type: str | None = Query(None),
    db: Session = Depends(get_db),
):
    try:
        user_uuid = uuid.UUID(user_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="无效的用户 ID")

    query = (
        db.query(WrongBook, Question)
        .join(Question, WrongBook.question_id == Question.id)
        .filter(WrongBook.user_id == user_uuid, WrongBook.is_mastered.is_(False))
    )
    if type:
        query = query.filter(Question.type == type)

    results = query.order_by(WrongBook.last_wrong_at.desc()).all()

    items: list[dict[str, Any]] = []
    for wb, q in results:
        items.append({
            "id": str(wb.id),
            "question_id": str(q.id),
            "type": q.type,
            "content": q.content,
            "options": q.options or [],
            "answer": q.answer or "",
            "analysis": q.analysis or "",
            "wrong_count": wb.wrong_count,
            "last_wrong_at": wb.last_wrong_at.isoformat() if wb.last_wrong_at else "",
        })

    return {"total": len(items), "items": items}


@router.post("/wrong-book/master")
def mark_mastered(req: MasterRequest, db: Session = Depends(get_db)):
    try:
        user_uuid = uuid.UUID(req.user_id)
        question_uuid = uuid.UUID(req.question_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="无效的 ID")

    entry = (
        db.query(WrongBook)
        .filter(WrongBook.user_id == user_uuid, WrongBook.question_id == question_uuid)
        .first()
    )
    if not entry:
        raise HTTPException(status_code=404, detail="错题记录不存在")

    entry.is_mastered = True
    db.commit()
    return {"success": True}


@router.post("/wrong-book/start-practice")
def start_wrong_practice(req: StartWrongPracticeRequest, db: Session = Depends(get_db)):
    try:
        user_uuid = uuid.UUID(req.user_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="无效的用户 ID")

    query = (
        db.query(WrongBook, Question)
        .join(Question, WrongBook.question_id == Question.id)
        .filter(WrongBook.user_id == user_uuid, WrongBook.is_mastered.is_(False))
    )
    if req.type:
        query = query.filter(Question.type == req.type)

    # 错题练习改为随机抽题；如果数量不足，则返回全部可用错题
    query = query.order_by(func.random())
    if req.count and req.count > 0:
        query = query.limit(req.count)

    results = query.all()
    if not results:
        raise HTTPException(status_code=404, detail="没有可练习的错题")

    # 兜底再打乱一次，避免数据库层随机在某些场景下表现不稳定
    import random
    random.shuffle(results)

    session = PracticeSession(
        id=uuid.uuid4(),
        user_id=user_uuid,
        mode="wrong_book",
        total_questions=len(results),
        correct_count=0,
        started_at=datetime.utcnow(),
    )
    db.add(session)
    db.flush()

    question_list: list[dict[str, Any]] = []
    for _wb, q in results:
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


@router.get("/wrong-book/progress")
def get_progress(
    user_id: str,
    progress_type: str = Query(...),
    db: Session = Depends(get_db),
):
    try:
        user_uuid = uuid.UUID(user_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="无效的用户 ID")

    progress = (
        db.query(UserProgress)
        .filter(UserProgress.user_id == user_uuid, UserProgress.progress_type == progress_type)
        .first()
    )
    if not progress:
        return {"has_progress": False}

    return {
        "has_progress": True,
        "current_index": progress.current_index,
        "question_ids": progress.question_ids,
        "filter_type": progress.filter_type,
        "updated_at": progress.updated_at.isoformat() if progress.updated_at else "",
    }


@router.post("/wrong-book/save-progress")
def save_progress(req: SaveProgressRequest, db: Session = Depends(get_db)):
    try:
        user_uuid = uuid.UUID(req.user_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="无效的用户 ID")

    progress = (
        db.query(UserProgress)
        .filter(UserProgress.user_id == user_uuid, UserProgress.progress_type == req.progress_type)
        .first()
    )
    if progress:
        progress.current_index = req.current_index
        progress.question_ids = req.question_ids
        progress.filter_type = req.filter_type
        progress.updated_at = datetime.utcnow()
    else:
        progress = UserProgress(
            id=uuid.uuid4(),
            user_id=user_uuid,
            progress_type=req.progress_type,
            current_index=req.current_index,
            question_ids=req.question_ids,
            filter_type=req.filter_type,
            updated_at=datetime.utcnow(),
        )
        db.add(progress)

    db.commit()
    return {"success": True}
