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

    try:
        db.session.execute(text("SELECT 1"))
        pg_status = "ok"
        ext = db.session.execute(
            text("SELECT 1 FROM pg_extension WHERE extname = 'vector'")
        ).fetchone()
        pgvector_status = "ok" if ext else "error"
        settings_row = AppSettings.query.first()
        selected_model = settings_row.generation_model if settings_row else "llama3.2:3b"
    except Exception:
        logger.exception("System health check failed")

    ollama_ok = ollama_service.check_status()

    return jsonify({
        "backend": "ok",
        "postgresql": pg_status,
        "pgvector": pgvector_status,
        "ollama": "ok" if ollama_ok else "error",
        "selected_model": selected_model,
    }), 200