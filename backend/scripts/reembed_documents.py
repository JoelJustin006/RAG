"""Safe, non-destructive embedding migration script for existing DocumentChunk rows.

Usage:
    python scripts/reembed_documents.py --dry-run
    python scripts/reembed_documents.py
    python scripts/reembed_documents.py --force --rebuild-index
"""
import argparse
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import text  # noqa: E402
from app import create_app  # noqa: E402
from app.extensions import db  # noqa: E402
from app.models.document import Document, DocumentChunk  # noqa: E402
from app.services.ollama_service import (  # noqa: E402
    generate_embeddings_batch,
    get_active_provider,
    get_default_embedding_model,
)

EXPECTED_DIMENSION = 768
BATCH_SIZE = 20


def reembed(owner_id=None, force=False, dry_run=False, rebuild_index=False):
    app = create_app()
    with app.app_context():
        provider = get_active_provider()
        target_model = get_default_embedding_model()

        query = Document.query
        if owner_id:
            query = query.filter_by(owner_id=owner_id)
        docs = query.order_by(Document.id.asc()).all()

        total_updated = 0
        for doc in docs:
            chunk_q = DocumentChunk.query.filter_by(document_id=doc.id).order_by(DocumentChunk.id.asc())
            chunks = chunk_q.all()
            if not chunks:
                continue

            to_process = [
                c for c in chunks
                if force or c.embedding is None or c.embedding_model != target_model
            ]
            if not to_process:
                continue

            print(
                f"[doc={doc.id} owner={doc.owner_id}] '{doc.original_filename}': "
                f"{len(to_process)}/{len(chunks)} chunks -> {provider}:{target_model}"
            )
            if dry_run:
                total_updated += len(to_process)
                continue

            for i in range(0, len(to_process), BATCH_SIZE):
                batch = to_process[i:i + BATCH_SIZE]
                texts = [c.content for c in batch]
                vectors = generate_embeddings_batch(texts, model=target_model)
                for chunk, vec in zip(batch, vectors):
                    if len(vec) != EXPECTED_DIMENSION:
                        raise ValueError(
                            f"Expected {EXPECTED_DIMENSION}-dim embedding, got {len(vec)} for chunk {chunk.id}"
                        )
                    chunk.embedding = vec
                    chunk.embedding_model = target_model
                db.session.commit()
                total_updated += len(batch)

        if not dry_run:
            if rebuild_index:
                db.session.execute(text("REINDEX INDEX ix_document_chunks_embedding_hnsw;"))
            else:
                db.session.execute(
                    text(
                        "CREATE INDEX IF NOT EXISTS ix_document_chunks_embedding_hnsw "
                        "ON document_chunks USING hnsw (embedding vector_cosine_ops);"
                    )
                )
            db.session.commit()

        action = "Would re-embed" if dry_run else "Re-embedded"
        print(f"Done. {action} {total_updated} chunk(s) using {provider}:{target_model}.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Re-embed document chunks for the configured AI provider.")
    parser.add_argument("--owner-id", default=None, help="Only re-embed documents for a specific owner_id.")
    parser.add_argument("--force", action="store_true", help="Re-embed all chunks even if embedding_model matches.")
    parser.add_argument("--dry-run", action="store_true", help="Preview chunks to re-embed without modifying the database.")
    parser.add_argument("--rebuild-index", action="store_true", help="Run REINDEX on ix_document_chunks_embedding_hnsw after migration.")
    args = parser.parse_args()
    reembed(
        owner_id=args.owner_id,
        force=args.force,
        dry_run=args.dry_run,
        rebuild_index=args.rebuild_index,
    )
