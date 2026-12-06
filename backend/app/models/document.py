from datetime import datetime
from ..extensions import db
from pgvector.sqlalchemy import Vector

class Document(db.Model):
    __tablename__ = 'documents'

    id = db.Column(db.Integer, primary_key=True)
    filename = db.Column(db.String(255), nullable=False)
    original_filename = db.Column(db.String(255), nullable=False)
    file_type = db.Column(db.String(50), nullable=False)
    file_size = db.Column(db.Integer, nullable=False)
    storage_path = db.Column(db.String(512), nullable=False)
    
    # Statuses: Uploaded, Extracting, Chunking, Embedding, Indexed, Failed
    status = db.Column(db.String(50), default='Uploaded')
    error_message = db.Column(db.Text, nullable=True)
    owner_id = db.Column(db.String(64), nullable=False, default='default', index=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    chunks = db.relationship('DocumentChunk', backref='document', cascade='all, delete-orphan', lazy=True)

class DocumentChunk(db.Model):
    __tablename__ = 'document_chunks'

    id = db.Column(db.Integer, primary_key=True)
    document_id = db.Column(db.Integer, db.ForeignKey('documents.id', ondelete='CASCADE'), nullable=False)
    
    content = db.Column(db.Text, nullable=False)
    page_number = db.Column(db.Integer, nullable=True)
    
    # 768 dimensions matches nomic-embed-text
    embedding = db.Column(Vector(768), nullable=True)
    embedding_model = db.Column(db.String(100), nullable=True)