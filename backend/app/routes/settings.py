import os
import re
import requests
from flask import Blueprint, request, jsonify, current_app
from flask_jwt_extended import jwt_required, get_jwt_identity, get_jwt
from sqlalchemy import func
from passlib.hash import pbkdf2_sha256
from ..extensions import db
from ..models.settings import UserAccount, AppSettings
from ..models.user import User, RevokedToken
from ..models.document import Document, DocumentChunk
from ..models.collection import Collection
from ..models.chat import Chat
from .auth import get_authenticated_owner_id
from .documents import _is_safe_upload_path

settings_bp = Blueprint("settings", __name__)
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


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

    user = None
    try:
        uid = get_jwt_identity()
        if uid:
            user = User.query.get(int(uid))
    except Exception:
        user = None

    from ..services import ollama_service
    llm_provider = ollama_service.get_active_llm_provider()
    embedding_provider = ollama_service.get_active_embedding_provider()
    resolved_gen_model = (
        ollama_service.get_default_generation_model()
        if ollama_service.is_gemini_llm_provider()
        else settings.generation_model
    )
    resolved_embed_model = (
        ollama_service.get_default_embedding_model()
        if ollama_service.is_gemini_embedding_provider()
        else settings.embedding_model
    )

    return {
        "account": {
            "id": user.id if user else None,
            "full_name": user.full_name if user else account.username,
            "username": user.full_name if user else account.username,
            "email": user.email if user else account.email,
            "has_password": bool(user.password_hash if user else account.password_hash),
            "created_at": (user.created_at if user else account.created_at).isoformat()
            if (user.created_at if user else account.created_at)
            else None,
            "status": "Active",
        },
        "appearance": {
            "theme": settings.theme,
        },
        "providers": {
            "llm_provider": llm_provider,
            "embedding_provider": embedding_provider,
        },
        "ollama": {
            "ollama_url": settings.ollama_url,
            "generation_model": resolved_gen_model,
            "embedding_model": resolved_embed_model,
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

    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404

    name_input = data.get("full_name") if "full_name" in data else data.get("username")
    if name_input is not None:
        full_name = (name_input or "").strip()
        if len(full_name) < 2:
            return jsonify({"error": "Full name must be at least 2 characters."}), 400
        account.username = full_name
        user.full_name = full_name

    if "email" in data:
        email = (data.get("email") or "").strip().lower()
        if not email or not _EMAIL_RE.match(email):
            return jsonify({"error": "Please enter a valid email address."}), 400
        if email != user.email and User.query.filter(User.email == email, User.id != user.id).first():
            return jsonify({"error": "An account with this email already exists."}), 409
        account.email = email
        user.email = email

    db.session.commit()
    return jsonify({
        "id": user.id,
        "full_name": user.full_name,
        "username": user.full_name,
        "email": user.email,
        "has_password": bool(user.password_hash),
        "created_at": user.created_at.isoformat() if user.created_at else None,
        "status": "Active",
    }), 200


@settings_bp.post("/api/settings/account/password")
@jwt_required()
def change_password():
    owner_id = _owner()
    account = get_or_create_account(owner_id)
    data = request.get_json(silent=True) or {}

    user_id = int(get_jwt_identity())
    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404

    current_pw = data.get("current_password") or ""
    new_pw = data.get("new_password") or ""
    confirm_pw = data.get("confirm_new_password")

    if not current_pw:
        return jsonify({"error": "Current password is required."}), 400
    if len(new_pw) < 6:
        return jsonify({"error": "New password must be at least 6 characters."}), 400
    if confirm_pw is not None and new_pw != confirm_pw:
        return jsonify({"error": "New passwords do not match."}), 400

    if not pbkdf2_sha256.verify(current_pw, user.password_hash):
        return jsonify({"error": "Current password is incorrect."}), 401

    hashed = pbkdf2_sha256.hash(new_pw)
    user.password_hash = hashed
    account.password_hash = hashed
    db.session.commit()
    return jsonify({"message": "Password updated successfully."}), 200


@settings_bp.delete("/api/settings/account")
@jwt_required()
def delete_account():
    user_id = int(get_jwt_identity())
    owner_id = f"user_{user_id}"
    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "User not found."}), 404

    data = request.get_json(silent=True) or {}
    current_pw = data.get("current_password") or ""
    confirmation = (data.get("confirmation") or "").strip()

    if confirmation != "DELETE":
        return jsonify({"error": "Please type DELETE to confirm account deletion."}), 400
    if not current_pw or not pbkdf2_sha256.verify(current_pw, user.password_hash):
        return jsonify({"error": "Current password is incorrect."}), 401

    file_paths = []
    try:
        docs = Document.query.filter_by(owner_id=owner_id).all()
        for doc in docs:
            if doc.storage_path:
                file_paths.append(doc.storage_path)

        for chat in Chat.query.filter_by(owner_id=owner_id).all():
            db.session.delete(chat)

        for col in Collection.query.filter_by(owner_id=owner_id).all():
            db.session.delete(col)

        for doc in docs:
            db.session.delete(doc)

        AppSettings.query.filter_by(owner_id=owner_id).delete(synchronize_session=False)
        UserAccount.query.filter_by(owner_id=owner_id).delete(synchronize_session=False)

        jti = get_jwt().get("jti")
        if jti and not RevokedToken.query.filter_by(jti=jti).first():
            db.session.add(RevokedToken(jti=jti))

        db.session.delete(user)
        db.session.commit()
    except Exception:
        db.session.rollback()
        return jsonify({"error": "Failed to delete account. No data was removed."}), 500

    from ..services.storage_service import delete_stored_file
    for path in file_paths:
        delete_stored_file(path)

    return jsonify({"message": "Account and all associated data have been permanently deleted."}), 200


@settings_bp.post("/api/settings/ollama/test")
@jwt_required()
def test_ollama_connection():
    from ..services import gemini_service
    from ..services.ollama_service import (
        _get_headers,
        get_active_embedding_provider,
        get_active_llm_provider,
        is_gemini_llm_provider,
    )

    llm_provider = get_active_llm_provider()
    embedding_provider = get_active_embedding_provider()

    if is_gemini_llm_provider():
        gemini_ok = gemini_service.check_status()
        if not gemini_ok:
            return jsonify({
                "status": "error",
                "provider": "gemini",
                "llm_provider": llm_provider,
                "embedding_provider": embedding_provider,
                "url": "https://generativelanguage.googleapis.com",
                "models_count": 0,
                "models": [],
                "detail": "Gemini API is unreachable or GEMINI_API_KEY is not configured.",
            }), 503
        try:
            models = gemini_service.list_models()
        except Exception:
            models = []
        return jsonify({
            "status": "ok",
            "provider": "gemini",
            "llm_provider": llm_provider,
            "embedding_provider": embedding_provider,
            "url": "https://generativelanguage.googleapis.com",
            "models_count": len(models),
            "models": models,
            "detail": f"Connected to Gemini ({len(models)} model(s) available)",
        }), 200

    owner_id = _owner()
    settings = get_or_create_settings(owner_id)
    data = request.get_json(silent=True) or {}
    url = (data.get("ollama_url") or settings.ollama_url).strip().rstrip("/")
    if not (url.startswith("http://") or url.startswith("https://")):
        return jsonify({"status": "error", "detail": "Invalid URL format"}), 400

    try:
        res = requests.get(f"{url}/api/tags", headers=_get_headers(), timeout=5)
        res.raise_for_status()
        models = res.json().get("models", [])
        return jsonify({
            "status": "ok",
            "provider": "ollama",
            "llm_provider": llm_provider,
            "embedding_provider": embedding_provider,
            "url": url,
            "models_count": len(models),
            "models": models,
            "detail": f"Connected to Ollama ({len(models)} model(s) available)",
        }), 200
    except Exception as e:
        return jsonify({
            "status": "error",
            "provider": "ollama",
            "llm_provider": llm_provider,
            "embedding_provider": embedding_provider,
            "url": url,
            "detail": f"Connection failed: {str(e)}",
        }), 503
