from flask import Blueprint, jsonify
from flask_jwt_extended import jwt_required
from sqlalchemy import text, func
from ..extensions import db
from ..models.document import Document, DocumentChunk
from ..models.chat import Chat, Message
from ..models.collection import Collection, CollectionDocument
from ..models.settings import AppSettings
from ..services import gemini_service, ollama_service
from .auth import get_authenticated_owner_id

dashboard_bp = Blueprint("dashboard", __name__)

PROCESSING_STATUSES = ("Uploaded", "Extracting", "Chunking", "Embedding")


@dashboard_bp.get("/api/dashboard/summary")
@jwt_required()
def dashboard_summary():
    owner_id = get_authenticated_owner_id()

    # 1. System Health
    pg_ok = False
    pgvector_ok = False
    pgvector_version = None
    try:
        db.session.execute(text("SELECT 1"))
        pg_ok = True
        ext_row = db.session.execute(
            text("SELECT extversion FROM pg_extension WHERE extname = 'vector'")
        ).fetchone()
        if ext_row:
            pgvector_ok = True
            pgvector_version = ext_row[0]
    except Exception:
        pg_ok = False

    llm_provider = ollama_service.get_active_llm_provider()
    embedding_provider = ollama_service.get_active_embedding_provider()

    settings = AppSettings.query.filter_by(owner_id=owner_id).first() if pg_ok else None
    if ollama_service.is_gemini_llm_provider():
        selected_llm = ollama_service.get_default_generation_model()
    else:
        selected_llm = settings.generation_model if settings else ollama_service.get_default_generation_model()

    if ollama_service.is_gemini_embedding_provider():
        embedding_model = ollama_service.get_default_embedding_model()
    else:
        embedding_model = settings.embedding_model if settings else ollama_service.get_default_embedding_model()

    ollama_ok = ollama_service.check_status()
    embedding_ok = ollama_ok if embedding_provider == llm_provider else ollama_service.check_embedding_status()

    pulled_names = set()
    if ollama_ok:
        try:
            pulled_names = {m.get("name", "") for m in ollama_service.list_models()}
        except Exception:
            pass

    def _is_model_present(name):
        return name in pulled_names or f"{name}:latest" in pulled_names

    selected_llm_available = _is_model_present(selected_llm) if ollama_ok else False
    if embedding_provider == llm_provider:
        embedding_model_available = _is_model_present(embedding_model) if ollama_ok else False
    elif ollama_service.is_gemini_embedding_provider():
        try:
            embedding_model_available = embedding_ok and gemini_service.validate_model(embedding_model)
        except Exception:
            embedding_model_available = False
    else:
        embedding_model_available = embedding_ok and ollama_service.validate_model(embedding_model)

    # 2. Document Analytics
    docs = Document.query.filter_by(owner_id=owner_id).order_by(Document.created_at.desc()).all() if pg_ok else []
    total_docs = len(docs)
    indexed_docs = sum(1 for d in docs if d.status == "Indexed")
    processing_docs = sum(1 for d in docs if d.status in PROCESSING_STATUSES)
    failed_docs = sum(1 for d in docs if d.status == "Failed")
    storage_bytes = sum(d.file_size or 0 for d in docs)

    total_chunks = 0
    if pg_ok and total_docs > 0:
        total_chunks = (
            db.session.query(func.count(DocumentChunk.id))
            .join(Document, DocumentChunk.document_id == Document.id)
            .filter(Document.owner_id == owner_id)
            .scalar()
            or 0
        )

    type_counts = {}
    for d in docs:
        key = (d.file_type or "other").upper()
        type_counts[key] = type_counts.get(key, 0) + 1

    by_file_type = [{"name": k, "count": v} for k, v in sorted(type_counts.items())]
    by_status = [
        {"name": "Indexed", "count": indexed_docs},
        {"name": "Processing", "count": processing_docs},
        {"name": "Failed", "count": failed_docs},
    ]

    recent_documents = [
        {
            "id": d.id,
            "original_filename": d.original_filename,
            "file_type": d.file_type,
            "file_size": d.file_size,
            "status": d.status,
            "created_at": d.created_at.isoformat() if d.created_at else None,
        }
        for d in docs[:5]
    ]

    # 3. Chat Analytics
    total_conversations = Chat.query.filter_by(owner_id=owner_id).count() if pg_ok else 0
    recent_chat_rows = Chat.query.filter_by(owner_id=owner_id).order_by(Chat.created_at.desc()).limit(5).all() if pg_ok else []
    recent_chats = [
        {
            "id": c.id,
            "title": c.title,
            "created_at": c.created_at.isoformat() if c.created_at else None,
            "message_count": len(c.messages),
        }
        for c in recent_chat_rows
    ]

    recent_question_rows = (
        Message.query.join(Chat, Message.chat_id == Chat.id)
        .filter(Chat.owner_id == owner_id, Message.role == "user")
        .order_by(Message.created_at.desc(), Message.id.desc())
        .limit(5)
        .all()
        if pg_ok
        else []
    )
    recent_questions = [
        {
            "id": m.id,
            "chat_id": m.chat_id,
            "content": m.content,
            "created_at": m.created_at.isoformat() if m.created_at else None,
        }
        for m in recent_question_rows
    ]

    # 4. Recent Collections
    col_rows = (
        Collection.query.filter_by(owner_id=owner_id)
        .order_by(Collection.updated_at.desc(), Collection.created_at.desc())
        .limit(4)
        .all()
        if pg_ok
        else []
    )
    recent_collections = []
    for c in col_rows:
        doc_count = CollectionDocument.query.filter_by(collection_id=c.id).count()
        recent_collections.append({
            "id": c.id,
            "name": c.name,
            "document_count": doc_count,
            "updated_at": c.updated_at.isoformat() if c.updated_at else None,
        })

    return jsonify({
        "system_health": {
            "backend": "ok",
            "postgresql": "ok" if pg_ok else "error",
            "pgvector": "ok" if pgvector_ok else "error",
            "pgvector_version": pgvector_version,
            "ai_provider": llm_provider,
            "llm_provider": llm_provider,
            "embedding_provider": embedding_provider,
            "ollama": "ok" if ollama_ok else "error",
            "llm_status": "ok" if ollama_ok else "error",
            "embedding_status": "ok" if embedding_ok else "error",
            "selected_llm": selected_llm,
            "selected_llm_available": selected_llm_available,
            "embedding_model": embedding_model,
            "embedding_model_available": embedding_model_available,
        },
        "document_analytics": {
            "total_documents": total_docs,
            "indexed_documents": indexed_docs,
            "processing_documents": processing_docs,
            "failed_documents": failed_docs,
            "total_chunks": int(total_chunks),
            "storage_bytes": int(storage_bytes),
            "by_status": by_status,
            "by_file_type": by_file_type,
        },
        "chat_analytics": {
            "total_conversations": total_conversations,
            "recent_chats": recent_chats,
            "recent_questions": recent_questions,
        },
        "recent_documents": recent_documents,
        "recent_collections": recent_collections,
    }), 200
