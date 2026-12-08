import logging
from flask import Blueprint, jsonify
from sqlalchemy import text
from ..extensions import db
from ..services import ollama_service
from ..models.settings import AppSettings

logger = logging.getLogger(__name__)
health_bp = Blueprint("health", __name__)


@health_bp.get("/health")
def health():
    return jsonify({
        "status": "ok",
        "service": "personal-rag-assistant",
        "version": "0.1.0",
    })


@health_bp.get("/health/db")
def health_db():
    try:
        db.session.execute(text("SELECT 1"))
        return jsonify({"status": "ok", "database": "reachable"})
    except Exception:
        logger.exception("Database health check failed")
        return jsonify({
            "status": "error",
            "database": "unreachable",
            "detail": "Database connection failed",
        }), 503


@health_bp.get("/health/system")
def health_system():
    pg_status = "error"
    pgvector_status = "error"
    selected_model = None
    llm_provider = ollama_service.get_active_llm_provider()
    embedding_provider = ollama_service.get_active_embedding_provider()
    embedding_model = ollama_service.get_default_embedding_model()

    try:
        db.session.execute(text("SELECT 1"))
        pg_status = "ok"
        ext = db.session.execute(
            text("SELECT 1 FROM pg_extension WHERE extname = 'vector'")
        ).fetchone()
        pgvector_status = "ok" if ext else "error"
        settings_row = AppSettings.query.first()
        if ollama_service.is_gemini_llm_provider():
            selected_model = ollama_service.get_default_generation_model()
        else:
            selected_model = settings_row.generation_model if settings_row else ollama_service.get_default_generation_model()
    except Exception:
        logger.exception("System health check failed")

    llm_ok = ollama_service.check_status()
    embedding_ok = llm_ok if embedding_provider == llm_provider else ollama_service.check_embedding_status()

    return jsonify({
        "backend": "ok",
        "postgresql": pg_status,
        "pgvector": pgvector_status,
        "ai_provider": llm_provider,
        "llm_provider": llm_provider,
        "embedding_provider": embedding_provider,
        "ollama": "ok" if llm_ok else "error",
        "llm_status": "ok" if llm_ok else "error",
        "embedding_status": "ok" if embedding_ok else "error",
        "selected_model": selected_model,
        "embedding_model": embedding_model,
    }), 200