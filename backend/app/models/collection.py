from datetime import datetime
from ..extensions import db


class Collection(db.Model):
    __tablename__ = 'collections'

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    description = db.Column(db.Text, nullable=True)
    owner_id = db.Column(db.String(64), nullable=False, default='default', index=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    document_links = db.relationship(
        'CollectionDocument',
        backref='collection',
        cascade='all, delete-orphan',
        lazy=True,
    )


class CollectionDocument(db.Model):
    __tablename__ = 'collection_documents'

    id = db.Column(db.Integer, primary_key=True)
    collection_id = db.Column(
        db.Integer,
        db.ForeignKey('collections.id', ondelete='CASCADE'),
        nullable=False,
        index=True,
    )
    document_id = db.Column(
        db.Integer,
        db.ForeignKey('documents.id', ondelete='CASCADE'),
        nullable=False,
        index=True,
    )
    added_at = db.Column(db.DateTime, default=datetime.utcnow)

    document = db.relationship('Document', backref=db.backref('collection_links', cascade='all, delete-orphan', lazy=True))

    __table_args__ = (
        db.UniqueConstraint('collection_id', 'document_id', name='uq_collection_document'),
    )
