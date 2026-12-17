from __future__ import annotations

import secrets

from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel, Field

from app.repositories.mcp_token import generate_mcp_token, read_mcp_token

router = APIRouter(prefix="/mcp-settings")
SETTINGS_PASSWORD = b"yyy"


class UnlockRequest(BaseModel):
    password: str = Field(max_length=100)


class GenerateTokenRequest(UnlockRequest):
    current_token: str = Field(default="", max_length=100)


def require_settings_password(password: str) -> None:
    if not secrets.compare_digest(password.encode(), SETTINGS_PASSWORD):
        raise HTTPException(status_code=401, detail="密码不正确")


@router.post("/unlock")
def unlock_settings(body: UnlockRequest, response: Response):
    require_settings_password(body.password)
    response.headers["Cache-Control"] = "no-store"
    return {"token": read_mcp_token()}


@router.post("/generate")
def generate_token(body: GenerateTokenRequest, response: Response):
    require_settings_password(body.password)
    token = generate_mcp_token(body.current_token)
    if token is None:
        raise HTTPException(status_code=409, detail="Token 已在其他窗口更新，请重新进入设置")
    response.headers["Cache-Control"] = "no-store"
    return {"token": token}
