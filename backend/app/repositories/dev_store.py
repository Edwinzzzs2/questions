from __future__ import annotations

import json
from pathlib import Path

from app.models import DevDbPayload, PreviewPayload
from app.settings import DB_FILE, LOCAL_DATA_DIR, PREVIEW_DIR, UPLOAD_DIR


def ensure_local_dirs() -> None:
    LOCAL_DATA_DIR.mkdir(parents=True, exist_ok=True)
    UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    PREVIEW_DIR.mkdir(parents=True, exist_ok=True)
    if not DB_FILE.exists():
        DB_FILE.write_text(
            json.dumps({"imports": []}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )


def save_preview(preview_id: str, preview_payload: PreviewPayload) -> Path:
    preview_file = PREVIEW_DIR / f"{preview_id}.json"
    preview_file.write_text(
        json.dumps(preview_payload, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return preview_file


def load_preview(preview_id: str) -> PreviewPayload:
    preview_file = PREVIEW_DIR / f"{preview_id}.json"
    return json.loads(preview_file.read_text(encoding="utf-8"))


def preview_exists(preview_id: str) -> bool:
    preview_file = PREVIEW_DIR / f"{preview_id}.json"
    return preview_file.exists()


def load_dev_db() -> DevDbPayload:
    if not DB_FILE.exists():
        return {"imports": []}
    content = DB_FILE.read_text(encoding="utf-8").strip()
    if not content:
        return {"imports": []}
    try:
        data = json.loads(content)
    except json.JSONDecodeError:
        return {"imports": []}
    if not isinstance(data, dict):
        return {"imports": []}
    if "imports" not in data or not isinstance(data["imports"], list):
        data["imports"] = []
    return data


def save_dev_db(data: DevDbPayload) -> None:
    DB_FILE.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")

