from __future__ import annotations

import hashlib
import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.db.base import get_db
from app.db.models import Question, QuestionBank
from app.models import ConfirmImportRequest, ImportResult
from app.repositories.dev_store import (
    ensure_local_dirs,
    load_dev_db,
    load_preview,
    preview_exists,
    save_dev_db,
    save_preview,
)
from app.services.deepseek_extract import parse_pdf_preview_by_deepseek
from app.services.pdf_preview import (
    is_missing_text,
    normalize_question_payload,
    parse_pdf_preview,
    save_upload_file,
)
from app.settings import DB_FILE, UPLOAD_DIR

router = APIRouter()


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def normalize_text(value: Any) -> str:
    return " ".join(str(value or "").split())


def build_question_signature(
    question_type: str,
    question: str,
    options: list[str],
    answer: str,
) -> tuple[str, str, tuple[str, ...], str]:
    normalized_options = tuple(normalize_text(option) for option in options if normalize_text(option))
    return (
        normalize_text(question_type).lower(),
        normalize_text(question),
        normalized_options,
        normalize_text(answer),
    )


@router.get("/uploaded-files")
def list_uploaded_files() -> dict[str, Any]:
    ensure_local_dirs()
    db = load_dev_db()
    files = db.get("files", [])
    # Sort by uploaded_at descending
    files.sort(key=lambda x: x.get("uploaded_at", ""), reverse=True)
    return {"files": files}


@router.post("/upload-pdf-preview")
def upload_pdf_preview(
    file: UploadFile | None = File(None),
    file_id: str | None = Form(None),
    start_page: int | None = Form(None),
    end_page: int | None = Form(None),
    extraction_mode: str = Form("rule"),
) -> dict[str, Any]:
    ensure_local_dirs()
    
    if file_id:
        db = load_dev_db()
        files = db.get("files", [])
        matched = next((f for f in files if f.get("file_id") == file_id), None)
        if not matched:
            raise HTTPException(status_code=404, detail="未找到该历史文件记录")
        saved_pdf = UPLOAD_DIR / f"{file_id}.pdf"
        if not saved_pdf.exists():
            raise HTTPException(status_code=404, detail="本地 PDF 文件已丢失")
        filename = matched["filename"]
        saved_size = matched["size"]
    else:
        if not file:
            raise HTTPException(status_code=400, detail="必须提供 file 或 file_id")
        filename = file.filename or "unknown.pdf"
        if not filename.lower().endswith(".pdf"):
            raise HTTPException(status_code=400, detail="仅支持 PDF 文件")

        temp_id = str(uuid.uuid4())
        temp_pdf = UPLOAD_DIR / f"temp_{temp_id}.pdf"
        saved_size = save_upload_file(file, temp_pdf)

        hash_str = hashlib.md5(f"{filename}_{saved_size}".encode("utf-8")).hexdigest()
        target_pdf = UPLOAD_DIR / f"{hash_str}.pdf"

        if target_pdf.exists():
            temp_pdf.unlink(missing_ok=True)
        else:
            temp_pdf.rename(target_pdf)

        file_id = hash_str
        saved_pdf = target_pdf

        db = load_dev_db()
        if "files" not in db:
            db["files"] = []
        if not any(f.get("file_id") == file_id for f in db["files"]):
            db["files"].append({
                "file_id": file_id,
                "filename": filename,
                "size": saved_size,
                "uploaded_at": utc_now_iso(),
            })
            save_dev_db(db)

    preview_id = str(uuid.uuid4())
    mode = extraction_mode.strip().lower()
    if mode not in {"rule", "deepseek"}:
        raise HTTPException(status_code=400, detail="extraction_mode 仅支持 rule 或 deepseek")
    if mode == "deepseek":
        if start_page is None or end_page is None:
            raise HTTPException(status_code=400, detail="DeepSeek 模式必须传入 start_page 和 end_page")
        parsed = parse_pdf_preview_by_deepseek(
            pdf_path=str(saved_pdf),
            start_page=start_page,
            end_page=end_page,
        )
    else:
        parsed = parse_pdf_preview(saved_pdf, start_page=start_page, end_page=end_page)
    preview_payload = {
        "preview_id": preview_id,
        "file_id": file_id,
        "filename": filename,
        "saved_size": saved_size,
        "created_at": utc_now_iso(),
        **parsed,
    }

    save_preview(preview_id=preview_id, preview_payload=preview_payload)
    return preview_payload


@router.post("/confirm-import")
def confirm_import(
    req: ConfirmImportRequest,
    db: Session = Depends(get_db),
) -> ImportResult:
    ensure_local_dirs()
    if not preview_exists(req.preview_id):
        raise HTTPException(status_code=404, detail="未找到预览数据")

    preview_data = load_preview(req.preview_id)
    filename = str(preview_data.get("filename", "unknown.pdf")).strip() or "unknown.pdf"
    file_hash = str(preview_data.get("file_id", "")).strip() or None
    import_id = str(uuid.uuid4())

    bank: QuestionBank | None = None
    reused_bank = False
    if file_hash:
        bank = (
            db.query(QuestionBank)
            .filter(QuestionBank.file_hash == file_hash, QuestionBank.is_deleted.is_(False))
            .order_by(QuestionBank.created_at.asc())
            .first()
        )
    if bank is None:
        bank = QuestionBank(
            id=uuid.uuid4(),
            name=filename,
            description=f"Imported from {filename} at {utc_now_iso()}",
            total_questions=0,
            created_at=datetime.utcnow(),
            file_hash=file_hash,
            is_deleted=False,
        )
        db.add(bank)
        db.flush()
    else:
        reused_bank = True
        if not bank.file_hash and file_hash:
            bank.file_hash = file_hash

    existing_signatures = {
        build_question_signature(question.type, question.content, question.options or [], question.answer or "")
        for question in db.query(Question).filter(Question.bank_id == bank.id).all()
    }

    added_count = 0
    skipped_count = 0
    candidate_questions = preview_data.get("candidate_questions", [])
    for item in candidate_questions:
        if not isinstance(item, dict):
            skipped_count += 1
            continue

        options = item.get("options", [])
        if not isinstance(options, list):
            options = []
        normalized_options = [normalize_text(option) for option in options if normalize_text(option)]
        normalized_type = normalize_text(item.get("type", "unknown")) or "unknown"
        normalized_question, normalized_answer, normalized_analysis = normalize_question_payload(
            normalized_type,
            question=item.get("question", ""),
            answer=item.get("answer", ""),
            analysis=item.get("analysis", ""),
        )
        normalized_question = normalize_text(normalized_question)
        normalized_answer = normalize_text(normalized_answer)
        normalized_analysis = normalize_text(normalized_analysis)
        if is_missing_text(normalized_question) or is_missing_text(normalized_answer):
            skipped_count += 1
            continue

        signature = build_question_signature(
            normalized_type,
            normalized_question,
            normalized_options,
            normalized_answer,
        )
        if signature in existing_signatures:
            skipped_count += 1
            continue

        existing_signatures.add(signature)
        q = Question(
            id=uuid.uuid4(),
            bank_id=bank.id,
            type=normalized_type,
            content=normalized_question,
            options=normalized_options,
            answer=normalized_answer,
            analysis=normalized_analysis,
            difficulty=1,
            created_at=datetime.utcnow(),
        )
        db.add(q)
        added_count += 1

    total_question_count = db.query(Question).filter(Question.bank_id == bank.id).count()
    bank.total_questions = total_question_count
    db.commit()

    return ImportResult(
        import_id=import_id,
        filename=bank.name,
        question_count=added_count,
        bank_id=str(bank.id),
        reused_bank=reused_bank,
        skipped_question_count=skipped_count,
        total_question_count=total_question_count,
    )


@router.get("/imports")
def list_imports() -> dict[str, Any]:
    ensure_local_dirs()
    db = load_dev_db()
    imports = db.get("imports", [])
    return {"count": len(imports), "imports": imports}
