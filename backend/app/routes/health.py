from fastapi import APIRouter

from app.services.pdf_preview import get_ocr_status

router = APIRouter()


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.get("/debug/ocr-status")
def debug_ocr_status() -> dict[str, object]:
    return get_ocr_status()
