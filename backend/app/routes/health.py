import logging
from flask import Blueprint, jsonify
from sqlalchemy import text
from ..extensions import db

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