from datetime import datetime
from ..extensions import db


class UserAccount(db.Model):
    __tablename__ = 'user_accounts'

    id = db.Column(db.Integer, primary_key=True)
    owner_id = db.Column(db.String(64), unique=True, nullable=False, default='default', index=True)
    username = db.Column(db.String(80), nullable=False, default='local_user')
    email = db.Column(db.String(120), nullable=False, default='user@localhost')
    password_hash = db.Column(db.String(255), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class AppSettings(db.Model):
    __tablename__ = 'app_settings'

    id = db.Column(db.Integer, primary_key=True)
    owner_id = db.Column(db.String(64), unique=True, nullable=False, default='default', index=True)

    # Appearance
    theme = db.Column(db.String(20), nullable=False, default='system')

    # Ollama
    ollama_url = db.Column(db.String(255), nullable=False, default='http://localhost:11434')
    generation_model = db.Column(db.String(100), nullable=False, default='llama3.2:3b')
    embedding_model = db.Column(db.String(100), nullable=False, default='nomic-embed-text')

    # RAG
    chunk_size = db.Column(db.Integer, nullable=False, default=600)
    chunk_overlap = db.Column(db.Integer, nullable=False, default=100)
    retrieval_top_k = db.Column(db.Integer, nullable=False, default=3)
    similarity_threshold = db.Column(db.Float, nullable=False, default=0.45)
    context_num_ctx = db.Column(db.Integer, nullable=False, default=2048)
    max_output_tokens = db.Column(db.Integer, nullable=False, default=512)
    temperature = db.Column(db.Float, nullable=False, default=0.3)

    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
