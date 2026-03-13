from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, File, Form, HTTPException, UploadFile

from app.models import ConfirmImportRequest, ImportResult
from app.repositories.dev_store import (
    ensure_local_dirs,
    load_dev_db,
    load_preview,
    preview_exists,
    save_dev_db,
    save_preview,
)
from app.services.pdf_preview import parse_pdf_preview, save_upload_file
from app.settings import DB_FILE, UPLOAD_DIR

router = APIRouter()


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


@router.post("/upload-pdf-preview")
def upload_pdf_preview(
    file: UploadFile = File(...),
    start_page: int | None = Form(None),
    end_page: int | None = Form(None),
) -> dict[str, Any]:
    ensure_local_dirs()
    filename = file.filename or "unknown.pdf"
    if not filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="仅支持 PDF 文件")

    preview_id = str(uuid.uuid4())
    saved_pdf = UPLOAD_DIR / f"{preview_id}.pdf"
    saved_size = save_upload_file(file, saved_pdf)

    parsed = parse_pdf_preview(saved_pdf, start_page=start_page, end_page=end_page)
    preview_payload = {
        "preview_id": preview_id,
        "filename": filename,
        "saved_size": saved_size,
        "created_at": utc_now_iso(),
        **parsed,
    }

    save_preview(preview_id=preview_id, preview_payload=preview_payload)
    return preview_payload


@router.post("/confirm-import")
def confirm_import(req: ConfirmImportRequest) -> ImportResult:
    ensure_local_dirs()
    if not preview_exists(req.preview_id):
        raise HTTPException(status_code=404, detail="未找到预览数据")

    preview_data = load_preview(req.preview_id)
    import_id = str(uuid.uuid4())

    record = {
        "import_id": import_id,
        "preview_id": req.preview_id,
        "filename": preview_data.get("filename", ""),
        "imported_at": utc_now_iso(),
        "stats": preview_data.get("stats", {}),
        "samples": preview_data.get("samples", []),
        "question_summary": preview_data.get("question_summary", {}),
        "questions_by_type": preview_data.get("grouped_questions", {}),
        "candidate_questions": preview_data.get("candidate_questions", []),
    }

    db = load_dev_db()
    db["imports"].append(record)
    save_dev_db(db)

    return ImportResult(
        import_id=import_id,
        filename=record["filename"],
        question_count=record["question_summary"].get("total", 0),
        total_imports=len(db["imports"]),
        db_file=str(DB_FILE),
    )


@router.get("/imports")
def list_imports() -> dict[str, Any]:
    ensure_local_dirs()
    db = load_dev_db()
    imports = db.get("imports", [])
    return {"count": len(imports), "imports": imports}
