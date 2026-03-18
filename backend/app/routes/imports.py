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
from app.services.pdf_preview import parse_pdf_preview, save_upload_file
from app.settings import DB_FILE, UPLOAD_DIR

router = APIRouter()


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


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
    
    # 1. 创建题库 (QuestionBank)
    bank_id = uuid.uuid4()
    question_summary = preview_data.get("question_summary", {})
    total_questions = question_summary.get("total", 0)
    
    # 尝试从 preview_data 中获取哈希值，如果之前没存，这里可能为空，但对于新逻辑建议补上
    # 这里暂时用 uuid 作为 hash 或者后续完善
    
    bank = QuestionBank(
        id=bank_id,
        name=preview_data.get("filename", "unknown.pdf"),
        description=f"Imported from {preview_data.get('filename')} at {utc_now_iso()}",
        total_questions=total_questions,
        created_at=datetime.utcnow(),
        file_hash=None, # 后续可以从 upload 阶段透传过来
        is_deleted=False
    )
    db.add(bank)
    db.flush() # 获取 bank.id
    
    # 2. 插入题目 (Questions)
    candidate_questions = preview_data.get("candidate_questions", [])
    
    for item in candidate_questions:
        # 处理选项列表
        options = item.get("options", [])
        if not isinstance(options, list):
            options = []
            
        q = Question(
            id=uuid.uuid4(),
            bank_id=bank.id,
            type=item.get("type", "unknown"),
            content=item.get("question", ""),
            options=options,
            answer=item.get("answer", ""),
            analysis=item.get("analysis", ""),
            difficulty=1, # 默认难度
            created_at=datetime.utcnow()
        )
        db.add(q)
        
    db.commit()

    return ImportResult(
        import_id=str(bank_id), # 这里 import_id 语义上对应 bank_id
        filename=bank.name,
        question_count=total_questions,
        bank_id=str(bank.id)
    )


@router.get("/imports")
def list_imports() -> dict[str, Any]:
    ensure_local_dirs()
    db = load_dev_db()
    imports = db.get("imports", [])
    return {"count": len(imports), "imports": imports}
