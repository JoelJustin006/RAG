from datetime import datetime
from ..extensions import db

class Chat(db.Model):
    __tablename__ = 'chats'

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(255), default="New Conversation")
    owner_id = db.Column(db.String(64), nullable=False, default='default', index=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    messages = db.relationship('Message', backref='chat', cascade='all, delete-orphan', lazy=True)

class Message(db.Model):
    __tablename__ = 'messages'

    id = db.Column(db.Integer, primary_key=True)
    chat_id = db.Column(db.Integer, db.ForeignKey('chats.id', ondelete='CASCADE'), nullable=False)
    role = db.Column(db.String(50), nullable=False)
    content = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    
    sources = db.relationship('MessageSource', backref='message', cascade='all, delete-orphan', lazy=True)

class MessageSource(db.Model):
    __tablename__ = 'message_sources'

    id = db.Column(db.Integer, primary_key=True)
    message_id = db.Column(db.Integer, db.ForeignKey('messages.id', ondelete='CASCADE'), nullable=False)
    chunk_id = db.Column(db.Integer, db.ForeignKey('document_chunks.id', ondelete='CASCADE'), nullable=False)
    relevance_score = db.Column(db.Float, nullable=True)