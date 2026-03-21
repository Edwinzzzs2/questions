from __future__ import annotations

import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.db.base import get_db
from app.db.models import User

router = APIRouter()


class CreateUserResponse(BaseModel):
    id: str
    nickname: str
    created_at: str


@router.post("/users", response_model=CreateUserResponse)
def create_user(db: Session = Depends(get_db)):
    user_count = db.query(User).count()
    seq = str(user_count + 1).zfill(3)  # 001, 002, ...
    user = User(
        id=uuid.uuid4(),
        nickname=f"用户{seq}",
        created_at=datetime.utcnow(),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return CreateUserResponse(
        id=str(user.id),
        nickname=user.nickname,
        created_at=user.created_at.isoformat(),
    )


@router.get("/users")
def list_users(db: Session = Depends(get_db)):
    users = db.query(User).order_by(User.created_at.asc()).all()
    return {
        "users": [
            {
                "id": str(u.id),
                "nickname": u.nickname,
                "created_at": u.created_at.isoformat() if u.created_at else "",
            }
            for u in users
        ]
    }


@router.get("/users/{user_id}")
def get_user(user_id: str, db: Session = Depends(get_db)):
    try:
        uid = uuid.UUID(user_id)
    except ValueError:
        raise HTTPException(status_code=400, detail="无效的用户 ID")
    user = db.query(User).filter(User.id == uid).first()
    if not user:
        raise HTTPException(status_code=404, detail="用户不存在")
    return {
        "id": str(user.id),
        "nickname": user.nickname,
        "created_at": user.created_at.isoformat() if user.created_at else "",
    }
