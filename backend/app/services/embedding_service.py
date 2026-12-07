import os
from ..models.document import DocumentChunk
from . import ollama_service
from ..extensions import db

DEFAULT_EMBED_MODEL = os.getenv("OLLAMA_EMBED_MODEL", "nomic-embed-text")
EXPECTED_DIMENSION = int(os.getenv("EMBEDDING_DIM", "768"))
BATCH_SIZE = 10

def get_embedding_model():
    return ollama_service.get_default_embedding_model()

def validate_model_safety(new_model):
    existing_chunk = DocumentChunk.query.first()
    if existing_chunk and existing_chunk.embedding_model != new_model:
        raise ValueError(
            f"Cannot switch embedding model to '{new_model}'. "
            f"Existing documents were embedded with '{existing_chunk.embedding_model}'. "
            "You must delete and re-process all documents before switching."
        )
    return True

def generate_and_store_embeddings(chunks_metadata, model_name=None):
    if not model_name:
        model_name = get_embedding_model()

    validate_model_safety(model_name)

    db_chunks = []
    
    # Process chunks in batches to prevent Ollama timeouts
    for i in range(0, len(chunks_metadata), BATCH_SIZE):
        batch = chunks_metadata[i:i + BATCH_SIZE]
        texts = [data["content"] for data in batch]
        
        try:
            # Send the whole batch to Ollama at once
            vectors = ollama_service.generate_embeddings_batch(texts, model=model_name)
            
            for data, vector in zip(batch, vectors):
                # Verify Dimension
                if len(vector) != EXPECTED_DIMENSION:
                    raise ValueError(f"Dimension mismatch: {len(vector)}")
                    
                # Create DB Object
                chunk = DocumentChunk(
                    content=data["content"],
                    page_number=data["page_number"],
                    embedding=vector,
                    embedding_model=model_name
                )
                db_chunks.append(chunk)
                
        except Exception as e:
            print(f"Batch failed at index {i}: {e}")
            raise e # Stop processing and mark document as Failed

    return db_chunks