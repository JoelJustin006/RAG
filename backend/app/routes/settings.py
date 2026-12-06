import requests
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity
from sqlalchemy import func
from passlib.hash import pbkdf2_sha256
from ..extensions import db
from ..models.settings import UserAccount, AppSettings
from ..models.user import User
from ..models.document import Document, DocumentChunk
from .auth import get_authenticated_owner_id

settings_bp = Blueprint("settings", __name__)


def _owner():
    return get_authenticated_owner_id()


def get_or_create_settings(owner_id="default"):
    settings = AppSettings.query.filter_by(owner_id=owner_id).first()
    if not settings:
        settings = AppSettings(owner_id=owner_id)
        db.session.add(settings)
        db.session.commit()
    return settings


def get_or_create_account(owner_id="default"):
    user = None
    try:
        uid = get_jwt_identity()
        if uid:
            user = User.query.get(int(uid))
    except Exception:
        user = None

    account = UserAccount.query.filter_by(owner_id=owner_id).first()
    if not account:
        account = UserAccount(
            owner_id=owner_id,
            username=user.full_name if user else "local_user",
            email=user.email if user else "user@localhost",
            password_hash=user.password_hash if user else None,
        )
        db.session.add(account)
        db.session.commit()
    return account


def _serialize_settings(account, settings, owner_id):
    doc_count = Document.query.filter_by(owner_id=owner_id).count()
    total_bytes = (
        db.session.query(func.coalesce(func.sum(Document.file_size), 0))
        .filter(Document.owner_id == owner_id)
        .scalar()
        or 0
    )
    chunk_count = (
        db.session.query(func.count(DocumentChunk.id))
        .join(Document, DocumentChunk.document_id == Document.id)
        .filter(Document.owner_id == owner_id)
        .scalar()
        or 0
    )
    max_content_bytes = int(current_app.config.get("MAX_CONTENT_LENGTH", 26214400))

    return {
        "account": {
            "username": account.username,
            "email": account.email,
            "has_password": bool(account.password_hash),
            "created_at": account.created_at.isoformat() if account.created_at else None,
        },
        "appearance": {
            "theme": settings.theme,
        },
        "ollama": {
            "ollama_url": settings.ollama_url,
            "generation_model": settings.generation_model,
            "embedding_model": settings.embedding_model,
        },
        "rag": {
            "chunk_size": settings.chunk_size,
            "chunk_overlap": settings.chunk_overlap,
            "retrieval_top_k": settings.retrieval_top_k,
            "similarity_threshold": settings.similarity_threshold,
            "context_num_ctx": settings.context_num_ctx,
            "max_output_tokens": settings.max_output_tokens,
            "temperature": settings.temperature,
        },
        "application": {
            "max_upload_mb": round(max_content_bytes / (1024 * 1024), 1),
            "supported_formats": ["pdf", "docx", "txt", "md"],
            "storage": {
                "document_count": int(doc_count),
                "chunk_count": int(chunk_count),
                "total_file_bytes": int(total_bytes),
            },
        },
    }


@settings_bp.get("/api/settings")
@jwt_required()
def get_settings():
    owner_id = _owner()
    account = get_or_create_account(owner_id)
    settings = get_or_create_settings(owner_id)
    return jsonify(_serialize_settings(account, settings, owner_id)), 200


@settings_bp.patch("/api/settings")
@jwt_required()
def update_settings():
    owner_id = _owner()
    account = get_or_create_account(owner_id)
    settings = get_or_create_settings(owner_id)
    data = request.get_json(silent=True) or {}

    warning = None

    # Appearance
    appearance = data.get("appearance") or {}
    if "theme" in appearance:
        theme = appearance["theme"]
        if theme not in ("light", "dark", "system"):
            return jsonify({"error": "theme must be light, dark, or system"}), 400
        settings.theme = theme

    # Ollama
    ollama = data.get("ollama") or {}
    if "ollama_url" in ollama:
        url = (ollama["ollama_url"] or "").strip().rstrip("/")
        if not (url.startswith("http://") or url.startswith("https://")):
            return jsonify({"error": "ollama_url must start with http:// or https://"}), 400
        settings.ollama_url = url
    if "generation_model" in ollama:
        gen = (ollama["generation_model"] or "").strip()
        if not gen:
            return jsonify({"error": "generation_model cannot be empty"}), 400
        settings.generation_model = gen
    if "embedding_model" in ollama:
        emb = (ollama["embedding_model"] or "").strip()
        if not emb:
            return jsonify({"error": "embedding_model cannot be empty"}), 400
        if emb != settings.embedding_model:
            has_chunks = (
                db.session.query(DocumentChunk.id)
                .join(Document, DocumentChunk.document_id == Document.id)
                .filter(Document.owner_id == owner_id, DocumentChunk.embedding.isnot(None))
                .first()
                is not None
            )
            if has_chunks:
                warning = (
                    "Existing document embeddings were generated with the previous model and remain intact. "
                    "Reprocess your documents if you switch embedding models."
                )
            settings.embedding_model = emb

    # RAG
    rag = data.get("rag") or {}
    if "chunk_size" in rag:
        cs = max(100, min(2000, int(rag["chunk_size"])))
        settings.chunk_size = cs
    if "chunk_overlap" in rag:
        co = max(0, min(500, int(rag["chunk_overlap"])))
        if co >= settings.chunk_size:
            co = max(0, settings.chunk_size - 50)
        settings.chunk_overlap = co
    if "retrieval_top_k" in rag:
        settings.retrieval_top_k = max(1, min(20, int(rag["retrieval_top_k"])))
    if "similarity_threshold" in rag:
        settings.similarity_threshold = max(0.0, min(1.0, float(rag["similarity_threshold"])))
    if "context_num_ctx" in rag:
        settings.context_num_ctx = max(1024, min(16384, int(rag["context_num_ctx"])))
    if "max_output_tokens" in rag:
        settings.max_output_tokens = max(64, min(2048, int(rag["max_output_tokens"])))
    if "temperature" in rag:
        settings.temperature = max(0.0, min(1.5, float(rag["temperature"])))

    db.session.commit()
    payload = _serialize_settings(account, settings, owner_id)
    if warning:
        payload["warning"] = warning
    return jsonify(payload), 200


@settings_bp.patch("/api/settings/account")
@jwt_required()
def update_account():
    owner_id = _owner()
    account = get_or_create_account(owner_id)
    data = request.get_json(silent=True) or {}

    user = User.query.get(int(get_jwt_identity()))
    if "username" in data:
        username = (data.get("username") or "").strip()
        if not username:
            return jsonify({"error": "Username cannot be empty"}), 400
        account.username = username
        if user:
            user.full_name = username

    if "email" in data:
        email = (data.get("email") or "").strip().lower()
        if not email or "@" not in email:
            return jsonify({"error": "Valid email is required"}), 400
        if user and email != user.email and User.query.filter_by(email=email).first():
            return jsonify({"error": "Email is already in use"}), 409
        account.email = email
        if user:
            user.email = email

    db.session.commit()
    return jsonify({
        "username": account.username,
        "email": account.email,
        "has_password": bool(account.password_hash),
        "created_at": account.created_at.isoformat() if account.created_at else None,
    }), 200


@settings_bp.post("/api/settings/account/password")
@jwt_required()
def change_password():
    owner_id = _owner()
    account = get_or_create_account(owner_id)
    data = request.get_json(silent=True) or {}

    current_pw = data.get("current_password") or ""
    new_pw = data.get("new_password") or ""

    if len(new_pw) < 6:
        return jsonify({"error": "New password must be at least 6 characters"}), 400

    if account.password_hash and not pbkdf2_sha256.verify(current_pw, account.password_hash):
        return jsonify({"error": "Current password is incorrect"}), 400

    account.password_hash = pbkdf2_sha256.hash(new_pw)
    user = User.query.get(int(get_jwt_identity()))
    if user:
        user.password_hash = account.password_hash
    db.session.commit()
    return jsonify({"message": "Password updated successfully"}), 200


@settings_bp.post("/api/settings/ollama/test")
@jwt_required()
def test_ollama_connection():
    owner_id = _owner()
    settings = get_or_create_settings(owner_id)
    data = request.get_json(silent=True) or {}
    url = (data.get("ollama_url") or settings.ollama_url).strip().rstrip("/")
    if not (url.startswith("http://") or url.startswith("https://")):
        return jsonify({"status": "error", "detail": "Invalid URL format"}), 400

    try:
        res = requests.get(f"{url}/api/tags", timeout=5)
        res.raise_for_status()
        models = res.json().get("models", [])
        return jsonify({
            "status": "ok",
            "url": url,
            "models_count": len(models),
            "models": models,
            "detail": f"Connected to Ollama ({len(models)} model(s) available)",
        }), 200
    except Exception as e:
        return jsonify({
            "status": "error",
            "url": url,
            "detail": f"Connection failed: {str(e)}",
        }), 503
