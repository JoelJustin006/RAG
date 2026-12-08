import os
from pathlib import Path
from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent

# Load backend/.env first, then root .env as fallback; never override OS/platform env vars.
load_dotenv(BACKEND_DIR / ".env", override=False)
load_dotenv(PROJECT_ROOT / ".env", override=False)


def _normalize_database_url(raw_url: str) -> str:
    url = (raw_url or "").strip()
    if url.startswith("postgres://"):
        url = "postgresql+psycopg://" + url[len("postgres://"):]
    elif url.startswith("postgresql://") and "+psycopg" not in url:
        url = "postgresql+psycopg://" + url[len("postgresql://"):]
    return url


def _parse_origins(raw_origins: str) -> list[str]:
    origins = [o.strip().rstrip("/") for o in (raw_origins or "").split(",") if o.strip()]
    return origins or ["http://localhost:5173"]


class Config:
    APP_ENV = (os.getenv("APP_ENV") or os.getenv("FLASK_ENV") or "development").strip().lower()
    IS_PRODUCTION = APP_ENV == "production" or os.getenv("RENDER", "").lower() == "true"

    SECRET_KEY = os.getenv("SECRET_KEY", "dev-insecure-change-me")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY") or SECRET_KEY

    if IS_PRODUCTION and (not SECRET_KEY or SECRET_KEY == "dev-insecure-change-me"):
        raise RuntimeError(
            "SECRET_KEY must be set to a strong random value in production."
        )

    FRONTEND_ORIGIN = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")
    FRONTEND_ORIGINS = _parse_origins(os.getenv("CORS_ORIGINS") or FRONTEND_ORIGIN)

    SQLALCHEMY_DATABASE_URI = _normalize_database_url(
        os.getenv(
            "DATABASE_URL",
            "postgresql+psycopg://rag_user:ragpass@localhost:5432/personal_rag",
        )
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    SQLALCHEMY_ENGINE_OPTIONS = {
        "pool_pre_ping": True,
        "pool_recycle": 300,
    }

    # Persistent storage ('local' for local/Render persistent disk, 's3' for S3/R2 object storage)
    STORAGE_BACKEND = os.getenv("STORAGE_BACKEND", "local").strip().lower()
    _upload_env = os.getenv("UPLOAD_FOLDER", "uploads")
    UPLOAD_FOLDER = str(
        Path(_upload_env) if Path(_upload_env).is_absolute() else (BACKEND_DIR / _upload_env)
    )
    MAX_CONTENT_LENGTH = int(os.getenv("MAX_CONTENT_LENGTH", "26214400"))

    S3_BUCKET = os.getenv("S3_BUCKET", "")
    S3_ENDPOINT_URL = os.getenv("S3_ENDPOINT_URL", "")
    S3_REGION = os.getenv("S3_REGION", "auto")
    S3_ACCESS_KEY_ID = os.getenv("S3_ACCESS_KEY_ID", "")
    S3_SECRET_ACCESS_KEY = os.getenv("S3_SECRET_ACCESS_KEY", "")
    S3_PREFIX = os.getenv("S3_PREFIX", "rag-documents").strip("/")

    # AI inference configuration ('gemini' for cloud production, 'ollama' for local dev)
    AI_PROVIDER = os.getenv("AI_PROVIDER", "ollama").strip().lower()
    LLM_PROVIDER = (os.getenv("LLM_PROVIDER") or AI_PROVIDER).strip().lower()
    EMBEDDING_PROVIDER = (os.getenv("EMBEDDING_PROVIDER") or AI_PROVIDER).strip().lower()
    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
    GEMINI_GEN_MODEL = os.getenv("GEMINI_GEN_MODEL", "gemini-3.5-flash-lite")
    GEMINI_EMBED_MODEL = os.getenv("GEMINI_EMBED_MODEL", "gemini-embedding-001")
    MAX_OUTPUT_TOKENS_LIMIT = int(os.getenv("MAX_OUTPUT_TOKENS_LIMIT", "2048"))

    OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")
    OLLAMA_API_KEY = os.getenv("OLLAMA_API_KEY", "")
    OLLAMA_GEN_MODEL = os.getenv("OLLAMA_GEN_MODEL") or os.getenv("OLLAMA_MODEL", "llama3.2:3b")
    OLLAMA_EMBED_MODEL = os.getenv("OLLAMA_EMBED_MODEL", "nomic-embed-text")
    EMBEDDING_DIM = int(os.getenv("EMBEDDING_DIM", "768"))
