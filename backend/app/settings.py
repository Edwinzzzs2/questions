import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[1]
ROOT_DIR = BASE_DIR.parent

# Env precedence (low -> high):
# 1) process env
# 2) repo root .env
# 3) repo root .env.local (for local overrides)
# 4) backend/.env (legacy compatibility)
load_dotenv(ROOT_DIR / ".env", override=False)
load_dotenv(ROOT_DIR / ".env.local", override=True)
load_dotenv(BASE_DIR / ".env", override=True)

LOCAL_DATA_DIR = BASE_DIR / "local_data"
UPLOAD_DIR = LOCAL_DATA_DIR / "uploads"
PREVIEW_DIR = LOCAL_DATA_DIR / "previews"
DB_FILE = LOCAL_DATA_DIR / "questions.dev.json"

MAX_UPLOAD_SIZE = 1024 * 1024 * 1024
CHUNK_SIZE = 1024 * 1024
MAX_PREVIEW_TEXT = 3000
MAX_PREVIEW_QUESTIONS = 30
MAX_EXTRACT_PAGES = 120
MAX_UPLOAD_PREVIEW_PAGES_RULE = int(os.getenv("MAX_UPLOAD_PREVIEW_PAGES_RULE", "50"))
MAX_UPLOAD_PREVIEW_PAGES_DEEPSEEK = int(os.getenv("MAX_UPLOAD_PREVIEW_PAGES_DEEPSEEK", "10"))
MAX_UPLOAD_PREVIEW_PAGES_RULE_WITH_OCR = int(os.getenv("MAX_UPLOAD_PREVIEW_PAGES_RULE_WITH_OCR", "110"))
# Backward compatibility for legacy references
MAX_UPLOAD_PREVIEW_PAGES = MAX_UPLOAD_PREVIEW_PAGES_RULE
OCR_RENDER_SCALE = 2.0
DEEPSEEK_BASE_URL = os.getenv("DEEPSEEK_BASE_URL", "https://api.deepseek.com")
DEEPSEEK_MODEL = os.getenv("DEEPSEEK_MODEL", "deepseek-chat")
DEEPSEEK_API_KEY = os.getenv("DEEPSEEK_API_KEY", "")
DEEPSEEK_MAX_IMAGE_PAGES = int(os.getenv("DEEPSEEK_MAX_IMAGE_PAGES", "8"))
DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://question:question@localhost:5432/question")
