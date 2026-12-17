from __future__ import annotations

import os
import secrets
from urllib.parse import urlsplit

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field

from app.repositories.mcp_token import generate_mcp_token, read_mcp_token

router = APIRouter(prefix="/mcp-settings")
SETTINGS_PASSWORD = b"yyy"


class UnlockRequest(BaseModel):
    password: str = Field(max_length=100)


class GenerateTokenRequest(UnlockRequest):
    current_token: str = Field(default="", max_length=100)


def require_settings_access(request: Request, password: str) -> None:
    local = request.client is not None and request.client.host in {"127.0.0.1", "::1"}
    configured_origin = os.getenv("MCP_SETTINGS_ORIGIN", "").strip()
    if not configured_origin and os.getenv("MCP_SETTINGS_ENABLED", "").lower() == "true":
        configured_origin = os.getenv("MCP_PUBLIC_URL", "").strip()
    configured = urlsplit(configured_origin)
    external_origin = (
        f"https://{configured.netloc}"
        if configured.scheme == "https" and configured.hostname
        else None
    )
    origin = request.headers.get("origin")
    is_local_origin = origin in {
        None, "http://127.0.0.1:3000", "http://localhost:3000", "http://[::1]:3000"
    }
    if not (local and is_local_origin) and (not external_origin or origin != external_origin):
        raise HTTPException(status_code=403, detail="当前网页地址未开放 MCP 设置")
    if not secrets.compare_digest(password.encode(), SETTINGS_PASSWORD):
        raise HTTPException(status_code=401, detail="密码不正确")


@router.post("/unlock")
def unlock_settings(body: UnlockRequest, request: Request, response: Response):
    require_settings_access(request, body.password)
    response.headers["Cache-Control"] = "no-store"
    return {"token": read_mcp_token()}


@router.post("/generate")
def generate_token(body: GenerateTokenRequest, request: Request, response: Response):
    require_settings_access(request, body.password)
    token = generate_mcp_token(body.current_token)
    if token is None:
        raise HTTPException(status_code=409, detail="Token 已在其他窗口更新，请重新进入设置")
    response.headers["Cache-Control"] = "no-store"
    return {"token": token}
