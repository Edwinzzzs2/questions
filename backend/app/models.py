from __future__ import annotations

from typing import Any

from pydantic import BaseModel


class ConfirmImportRequest(BaseModel):
    preview_id: str


class ImportResult(BaseModel):
    import_id: str
    filename: str
    question_count: int
    bank_id: str
    reused_bank: bool = False
    skipped_question_count: int = 0
    total_question_count: int = 0


PreviewPayload = dict[str, Any]
DevDbPayload = dict[str, Any]

