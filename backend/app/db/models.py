from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import ARRAY, JSONB, UUID
from sqlalchemy.orm import relationship

from app.db.base import Base


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    nickname = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)


class UserProgress(Base):
    __tablename__ = "user_progress"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    progress_type = Column(String, nullable=False)  # "wrong_book_memory" or "wrong_book_practice"
    current_index = Column(Integer, default=0)
    question_ids = Column(JSONB, nullable=True)  # ordered list of question IDs for the session
    filter_type = Column(String, nullable=True)  # question type filter applied
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class QuestionBank(Base):
    __tablename__ = "question_banks"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    total_questions = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow)
    file_hash = Column(String, nullable=True)
    is_deleted = Column(Boolean, default=False)

    questions = relationship("Question", back_populates="bank")


class Question(Base):
    __tablename__ = "questions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    bank_id = Column(UUID(as_uuid=True), ForeignKey("question_banks.id"), nullable=False)
    type = Column(String, nullable=False)  # single_choice, multiple_choice, etc.
    content = Column(Text, nullable=False)
    options = Column(JSONB, nullable=True)  # List of strings
    answer = Column(Text, nullable=True)
    analysis = Column(Text, nullable=True)
    difficulty = Column(Integer, default=1)
    created_at = Column(DateTime, default=datetime.utcnow)

    bank = relationship("QuestionBank", back_populates="questions")
    wrong_records = relationship("WrongBook", back_populates="question")
    practice_records = relationship("PracticeRecord", back_populates="question")
    review_queue_records = relationship("ReviewQueue", back_populates="question")


class PracticeSession(Base):
    __tablename__ = "practice_sessions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), nullable=True)
    mode = Column(String, nullable=False)  # random, wrong_book, exam
    source_bank_ids = Column(ARRAY(UUID(as_uuid=True)), nullable=True)
    total_questions = Column(Integer, default=0)
    correct_count = Column(Integer, default=0)
    started_at = Column(DateTime, default=datetime.utcnow)
    finished_at = Column(DateTime, nullable=True)

    records = relationship("PracticeRecord", back_populates="session")


class PracticeRecord(Base):
    __tablename__ = "practice_records"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    session_id = Column(UUID(as_uuid=True), ForeignKey("practice_sessions.id"), nullable=False)
    question_id = Column(UUID(as_uuid=True), ForeignKey("questions.id"), nullable=False)
    user_answer = Column(Text, nullable=True)
    is_correct = Column(Boolean, default=False)
    answered_at = Column(DateTime, default=datetime.utcnow)

    session = relationship("PracticeSession", back_populates="records")
    question = relationship("Question", back_populates="practice_records")


class WrongBook(Base):
    __tablename__ = "wrong_book"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), nullable=True)
    question_id = Column(UUID(as_uuid=True), ForeignKey("questions.id"), nullable=False)
    wrong_count = Column(Integer, default=1)
    last_wrong_at = Column(DateTime, default=datetime.utcnow)
    is_mastered = Column(Boolean, default=False)
    notes = Column(Text, nullable=True)

    question = relationship("Question", back_populates="wrong_records")


class ReviewQueue(Base):
    __tablename__ = "review_queue"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    question_id = Column(UUID(as_uuid=True), ForeignKey("questions.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    question = relationship("Question", back_populates="review_queue_records")
