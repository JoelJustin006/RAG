from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from sqlalchemy import func
from ..extensions import db
from ..models.collection import Collection, CollectionDocument
from ..models.document import Document, DocumentChunk
from .auth import get_authenticated_owner_id

collections_bp = Blueprint('collections', __name__)


def get_current_user_id():
    return get_authenticated_owner_id()


def _collection_stats(collection_id):
    links = (
        db.session.query(CollectionDocument, Document)
        .join(Document, CollectionDocument.document_id == Document.id)
        .filter(CollectionDocument.collection_id == collection_id)
        .order_by(CollectionDocument.added_at.desc())
        .all()
    )
    doc_ids = [doc.id for _, doc in links]
    total_chunks = 0
    if doc_ids:
        total_chunks = (
            db.session.query(func.count(DocumentChunk.id))
            .filter(DocumentChunk.document_id.in_(doc_ids))
            .scalar()
            or 0
        )
    total_size = sum(doc.file_size or 0 for _, doc in links)
    indexed_count = sum(1 for _, doc in links if doc.status == 'Indexed')
    recent_docs = [
        {
            "id": doc.id,
            "original_filename": doc.original_filename,
            "file_type": doc.file_type,
            "status": doc.status,
            "added_at": link.added_at.isoformat(),
        }
        for link, doc in links[:3]
    ]
    return {
        "document_count": len(links),
        "indexed_count": indexed_count,
        "total_chunks": int(total_chunks),
        "total_size": int(total_size),
        "recent_documents": recent_docs,
    }


@collections_bp.get("/api/collections")
@jwt_required()
def list_collections():
    owner_id = get_current_user_id()
    cols = (
        Collection.query.filter_by(owner_id=owner_id)
        .order_by(Collection.updated_at.desc(), Collection.created_at.desc())
        .all()
    )
    result = []
    for c in cols:
        stats = _collection_stats(c.id)
        result.append({
            "id": c.id,
            "name": c.name,
            "description": c.description,
            "created_at": c.created_at.isoformat(),
            "updated_at": c.updated_at.isoformat() if c.updated_at else c.created_at.isoformat(),
            **stats,
        })
    return jsonify(result), 200


@collections_bp.post("/api/collections")
@jwt_required()
def create_collection():
    owner_id = get_current_user_id()
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    description = (data.get("description") or "").strip() or None

    if not name:
        return jsonify({"error": "Collection name is required"}), 400

    existing = Collection.query.filter(
        Collection.owner_id == owner_id,
        func.lower(Collection.name) == name.lower(),
    ).first()
    if existing:
        return jsonify({"error": "A collection with this name already exists"}), 409

    col = Collection(name=name, description=description, owner_id=owner_id)
    db.session.add(col)
    db.session.commit()

    return jsonify({
        "id": col.id,
        "name": col.name,
        "description": col.description,
        "created_at": col.created_at.isoformat(),
        "updated_at": col.updated_at.isoformat(),
        "document_count": 0,
        "indexed_count": 0,
        "total_chunks": 0,
        "total_size": 0,
        "recent_documents": [],
    }), 201


@collections_bp.get("/api/collections/<int:collection_id>")
@jwt_required()
def get_collection(collection_id):
    owner_id = get_current_user_id()
    col = Collection.query.filter_by(id=collection_id, owner_id=owner_id).first_or_404()

    search_q = (request.args.get("q") or "").strip().lower()
    links = (
        db.session.query(CollectionDocument, Document)
        .join(Document, CollectionDocument.document_id == Document.id)
        .filter(CollectionDocument.collection_id == col.id)
        .order_by(CollectionDocument.added_at.desc())
        .all()
    )

    documents = []
    for link, doc in links:
        if search_q and search_q not in doc.original_filename.lower():
            continue
        chunk_count = DocumentChunk.query.filter_by(document_id=doc.id).count()
        documents.append({
            "id": doc.id,
            "original_filename": doc.original_filename,
            "file_type": doc.file_type,
            "file_size": doc.file_size,
            "status": doc.status,
            "chunk_count": chunk_count,
            "created_at": doc.created_at.isoformat(),
            "added_at": link.added_at.isoformat(),
        })

    stats = _collection_stats(col.id)
    return jsonify({
        "id": col.id,
        "name": col.name,
        "description": col.description,
        "created_at": col.created_at.isoformat(),
        "updated_at": col.updated_at.isoformat() if col.updated_at else col.created_at.isoformat(),
        **stats,
        "documents": documents,
    }), 200


@collections_bp.patch("/api/collections/<int:collection_id>")
@jwt_required()
def update_collection(collection_id):
    owner_id = get_current_user_id()
    col = Collection.query.filter_by(id=collection_id, owner_id=owner_id).first_or_404()
    data = request.get_json(silent=True) or {}

    if "name" in data:
        new_name = (data.get("name") or "").strip()
        if not new_name:
            return jsonify({"error": "Collection name cannot be empty"}), 400
        dup = Collection.query.filter(
            Collection.owner_id == owner_id,
            Collection.id != col.id,
            func.lower(Collection.name) == new_name.lower(),
        ).first()
        if dup:
            return jsonify({"error": "A collection with this name already exists"}), 409
        col.name = new_name

    if "description" in data:
        col.description = (data.get("description") or "").strip() or None

    db.session.commit()
    return jsonify({"id": col.id, "name": col.name, "description": col.description}), 200


@collections_bp.delete("/api/collections/<int:collection_id>")
@jwt_required()
def delete_collection(collection_id):
    owner_id = get_current_user_id()
    col = Collection.query.filter_by(id=collection_id, owner_id=owner_id).first_or_404()
    db.session.delete(col)
    db.session.commit()
    return jsonify({"message": "Collection deleted"}), 200


@collections_bp.post("/api/collections/<int:collection_id>/documents")
@jwt_required()
def add_documents_to_collection(collection_id):
    owner_id = get_current_user_id()
    col = Collection.query.filter_by(id=collection_id, owner_id=owner_id).first_or_404()
    data = request.get_json(silent=True) or {}

    doc_ids = data.get("document_ids")
    if doc_ids is None and data.get("document_id") is not None:
        doc_ids = [data.get("document_id")]
    if not doc_ids or not isinstance(doc_ids, list):
        return jsonify({"error": "document_ids list is required"}), 400

    added = 0
    for raw_id in doc_ids:
        doc = Document.query.get(int(raw_id))
        if not doc:
            continue
        exists = CollectionDocument.query.filter_by(
            collection_id=col.id,
            document_id=doc.id,
        ).first()
        if not exists:
            db.session.add(CollectionDocument(collection_id=col.id, document_id=doc.id))
            added += 1

    db.session.commit()
    return jsonify({"message": f"Added {added} document(s)", "added": added}), 200


@collections_bp.delete("/api/collections/<int:collection_id>/documents/<int:doc_id>")
@jwt_required()
def remove_document_from_collection(collection_id, doc_id):
    owner_id = get_current_user_id()
    col = Collection.query.filter_by(id=collection_id, owner_id=owner_id).first_or_404()
    link = CollectionDocument.query.filter_by(
        collection_id=col.id,
        document_id=doc_id,
    ).first_or_404()
    db.session.delete(link)
    db.session.commit()
    return jsonify({"message": "Document removed from collection"}), 200
