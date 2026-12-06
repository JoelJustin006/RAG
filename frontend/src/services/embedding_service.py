from ..models.document import DocumentChunk
from . import ollama_service
from ..extensions import db

DEFAULT_EMBED_MODEL = "nomic-embed-text"
EXPECTED_DIMENSION = 768

def get_embedding_model():
    """Retrieves the active embedding model. For now, defaults to the configured one."""
    # In a future phase, this could read from a User Settings table.
    return DEFAULT_EMBED_MODEL

def validate_model_safety(new_model):
    """
    Prevents switching to an embedding model that has different dimensions 
    if chunks already exist in the database.
    """
    existing_chunk = DocumentChunk.query.first()
    if existing_chunk and existing_chunk.embedding_model != new_model:
        # If dimensions differ, this would break pgvector. We must enforce consistency.
        raise ValueError(
            f"Cannot switch embedding model to '{new_model}'. "
            f"Existing documents were embedded with '{existing_chunk.embedding_model}'. "
            "You must delete and re-process all documents before switching."
        )
    return True

def generate_and_store_embeddings(chunks_metadata, model_name=None):
    """
    Takes a list of dicts with {'content': ..., 'page_number': ...}
    Generates embeddings and returns DocumentChunk objects ready for DB insertion.
    """
    if not model_name:
        model_name = get_embedding_model()

    validate_model_safety(model_name)

    db_chunks = []
    for data in chunks_metadata:
        content = data["content"]
        
        # 1. Generate Embedding
        vector = ollama_service.generate_embedding(content, model=model_name)
        
        # 2. Verify Dimension
        if len(vector) != EXPECTED_DIMENSION:
            raise ValueError(
                f"Embedding dimension mismatch! Model '{model_name}' returned {len(vector)} dimensions, "
                f"but the database expects {EXPECTED_DIMENSION}."
            )

        # 3. Create DB Object
        chunk = DocumentChunk(
            content=content,
            page_number=data["page_number"],
            embedding=vector,
            embedding_model=model_name
        )
        db_chunks.append(chunk)

    return db_chunks