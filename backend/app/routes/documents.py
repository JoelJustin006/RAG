import os
import uuid
from flask import Blueprint, request, jsonify, current_app, send_file
from flask_jwt_extended import jwt_required
from sqlalchemy import func
from ..extensions import db
from ..models.document import Document, DocumentChunk
from ..services.document_processor import process_document_async
from .auth import get_authenticated_owner_id

documents_bp = Blueprint('documents', __name__)
ALLOWED_EXTENSIONS = {'pdf', 'docx', 'txt', 'md'}

def _get_owner_id():
    return get_authenticated_owner_id()

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1].lower() in ALLOWED_EXTENSIONS

def _validate_file_signature(file_path, ext):
    with open(file_path, 'rb') as f:
        header = f.read(4096)
    if ext == 'pdf':
        return header.startswith(b'%PDF-')
    if ext == 'docx':
        return header.startswith(b'PK\x03\x04')
    if ext in ('txt', 'md'):
        try:
            header.decode('utf-8')
            return True
        except UnicodeDecodeError:
            return False
    return False

def _is_safe_upload_path(file_path):
    upload_root = os.path.realpath(current_app.config['UPLOAD_FOLDER'])
    target = os.path.realpath(file_path)
    return target == upload_root or target.startswith(upload_root + os.sep)

@documents_bp.post("/api/documents/upload")
@jwt_required()
def upload_document():
    if 'file' not in request.files:
        return jsonify({"error": "No file part"}), 400
        
    file = request.files['file']
    if file.filename == '':
        return jsonify({"error": "No selected file"}), 400

    if file and allowed_file(file.filename):
        original_filename = os.path.basename(file.filename).strip() or "uploaded_file"
        ext = original_filename.rsplit('.', 1)[1].lower()
        unique_filename = f"{uuid.uuid4().hex}.{ext}"
        
        upload_folder = current_app.config['UPLOAD_FOLDER']
        os.makedirs(upload_folder, exist_ok=True)
        file_path = os.path.join(upload_folder, unique_filename)
        
        # Save and validate file signature
        file.save(file_path)
        if not _validate_file_signature(file_path, ext):
            os.remove(file_path)
            return jsonify({"error": f"File content does not match .{ext} format"}), 400

        file_size = os.path.getsize(file_path)
        new_doc = Document(
            filename=unique_filename,
            original_filename=original_filename,
            file_type=ext,
            file_size=file_size,
            storage_path=file_path,
            status='Uploaded',
            owner_id=_get_owner_id()
        )
        db.session.add(new_doc)
        db.session.commit()

        process_document_async(new_doc.id, current_app._get_current_object())
        return jsonify({"message": "Upload successful", "document": {"id": new_doc.id}}), 202

    return jsonify({"error": "File type not allowed"}), 400

@documents_bp.get("/api/documents")
@jwt_required()
def get_documents():
    owner_id = _get_owner_id()
    docs = Document.query.filter_by(owner_id=owner_id).order_by(Document.created_at.desc()).all()
    chunk_counts = dict(
        db.session.query(DocumentChunk.document_id, func.count(DocumentChunk.id))
        .join(Document, DocumentChunk.document_id == Document.id)
        .filter(Document.owner_id == owner_id)
        .group_by(DocumentChunk.document_id)
        .all()
    )
    result = []
    for d in docs:
        result.append({
            "id": d.id,
            "original_filename": d.original_filename,
            "file_type": d.file_type,
            "file_size": d.file_size,
            "status": d.status,
            "error_message": d.error_message,
            "chunk_count": int(chunk_counts.get(d.id, 0)),
            "created_at": d.created_at.isoformat()
        })
    return jsonify(result), 200

@documents_bp.get("/api/documents/<int:doc_id>")
@jwt_required()
def get_document(doc_id):
    doc = Document.query.filter_by(id=doc_id, owner_id=_get_owner_id()).first_or_404()
    chunk_count = DocumentChunk.query.filter_by(document_id=doc.id).count()
    return jsonify({
        "id": doc.id,
        "original_filename": doc.original_filename,
        "file_type": doc.file_type,
        "file_size": doc.file_size,
        "status": doc.status,
        "error_message": doc.error_message,
        "chunk_count": chunk_count,
        "created_at": doc.created_at.isoformat()
    }), 200

@documents_bp.get("/api/documents/<int:doc_id>/file")
@jwt_required()
def get_document_file(doc_id):
    doc = Document.query.filter_by(id=doc_id, owner_id=_get_owner_id()).first_or_404()
    if not _is_safe_upload_path(doc.storage_path) or not os.path.exists(doc.storage_path):
        return jsonify({"error": "Document file not found"}), 404
    return send_file(doc.storage_path, as_attachment=False)

@documents_bp.get("/api/documents/<int:doc_id>/chunks")
@jwt_required()
def get_document_chunks(doc_id):
    doc = Document.query.filter_by(id=doc_id, owner_id=_get_owner_id()).first_or_404()
    chunks = (
        DocumentChunk.query.filter_by(document_id=doc.id)
        .order_by(DocumentChunk.page_number, DocumentChunk.id)
        .all()
    )
    preview_parts = []
    preview_len = 0
    for c in chunks:
        if preview_len >= 2000:
            break
        preview_parts.append(c.content)
        preview_len += len(c.content)
    extracted_preview = "\n\n".join(preview_parts)[:2000]

    return jsonify({
        "document_id": doc.id,
        "original_filename": doc.original_filename,
        "chunk_count": len(chunks),
        "extracted_text_preview": extracted_preview,
        "chunks": [
            {
                "id": c.id,
                "page_number": c.page_number,
                "content": c.content,
                "embedding_model": c.embedding_model,
            }
            for c in chunks
        ],
    }), 200

@documents_bp.delete("/api/documents/<int:doc_id>")
@jwt_required()
def delete_document(doc_id):
    doc = Document.query.filter_by(id=doc_id, owner_id=_get_owner_id()).first_or_404()
    if _is_safe_upload_path(doc.storage_path) and os.path.exists(doc.storage_path):
        os.remove(doc.storage_path)
    db.session.delete(doc)
    db.session.commit()
    return jsonify({"message": "Document deleted"}), 200

def _restart_processing(doc):
    DocumentChunk.query.filter_by(document_id=doc.id).delete()
    doc.status = 'Uploaded'
    doc.error_message = None
    db.session.commit()
    process_document_async(doc.id, current_app._get_current_object())

@documents_bp.post("/api/documents/<int:doc_id>/retry")
@jwt_required()
def retry_document(doc_id):
    doc = Document.query.filter_by(id=doc_id, owner_id=_get_owner_id()).first_or_404()
    _restart_processing(doc)
    return jsonify({"message": "Reprocessing started"}), 202

@documents_bp.post("/api/documents/<int:doc_id>/reprocess")
@jwt_required()
def reprocess_document(doc_id):
    doc = Document.query.filter_by(id=doc_id, owner_id=_get_owner_id()).first_or_404()
    _restart_processing(doc)
    return jsonify({"message": "Reprocessing started"}), 202