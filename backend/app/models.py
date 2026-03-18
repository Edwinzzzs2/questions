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


PreviewPayload = dict[str, Any]
DevDbPayload = dict[str, Any]

