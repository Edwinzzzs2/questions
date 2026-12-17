from __future__ import annotations

import fcntl
import os
import secrets
from pathlib import Path
from tempfile import NamedTemporaryFile

from app.settings import LOCAL_DATA_DIR

TOKEN_FILE = LOCAL_DATA_DIR / "mcp-token"


def read_mcp_token() -> str:
    try:
        return TOKEN_FILE.read_text(encoding="ascii").strip()
    except FileNotFoundError:
        return ""


def generate_mcp_token(expected_token: str) -> str | None:
    TOKEN_FILE.parent.mkdir(parents=True, exist_ok=True)
    lock_fd = os.open(TOKEN_FILE.with_suffix(".lock"), os.O_CREAT | os.O_RDWR, 0o600)
    with os.fdopen(lock_fd, "r+") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        if not secrets.compare_digest(read_mcp_token().encode(), expected_token.encode()):
            return None
        token = secrets.token_urlsafe(32)
        with NamedTemporaryFile(dir=TOKEN_FILE.parent, mode="w", encoding="ascii", delete=False) as file:
            temp = Path(file.name)
            try:
                file.write(token + "\n")
                file.close()
                temp.replace(TOKEN_FILE)
            finally:
                temp.unlink(missing_ok=True)
        return token
