"""Idempotent production database initialization script.

Safe to run on every deploy:
1. Ensures the pgvector extension is enabled.
2. Creates any missing tables via SQLAlchemy metadata without dropping or altering data.
3. Ensures the HNSW cosine similarity index exists on document_chunks.embedding (768-dim).
"""
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import text  # noqa: E402
from app import create_app  # noqa: E402
from app.extensions import db  # noqa: E402


def init_database() -> None:
    app = create_app()
    with app.app_context():
        db.session.execute(text("CREATE EXTENSION IF NOT EXISTS vector;"))
        db.session.commit()

        db.create_all()

        db.session.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_document_chunks_embedding_hnsw "
                "ON document_chunks USING hnsw (embedding vector_cosine_ops);"
            )
        )
        db.session.commit()

        ext = db.session.execute(
            text("SELECT extversion FROM pg_extension WHERE extname = 'vector';")
        ).fetchone()
        dim_row = db.session.execute(
            text(
                "SELECT format_type(atttypid, atttypmod) "
                "FROM pg_attribute "
                "WHERE attrelid = 'document_chunks'::regclass AND attname = 'embedding';"
            )
        ).fetchone()
        print(
            f"Database ready: pgvector={ext[0] if ext else 'missing'}, "
            f"embedding_type={dim_row[0] if dim_row else 'unknown'}"
        )


if __name__ == "__main__":
    init_database()
