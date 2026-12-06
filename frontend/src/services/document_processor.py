import os
import threading
import pymupdf
import docx
from flask import current_app
from ..extensions import db
from ..models.document import Document, DocumentChunk
from .chunker import chunk_text
from .embedding_service import generate_and_store_embeddings

def process_document_async(document_id, app_context):
    """Starts the background thread."""
    thread = threading.Thread(target=_process_pipeline, args=(document_id, app_context))
    thread.daemon = True
    thread.start()

def _process_pipeline(document_id, app):
    with app.app_context():
        doc = Document.query.get(document_id)
        if not doc:
            return

        try:
            # 1. Extracting
            doc.status = 'Extracting'
            db.session.commit()

            extracted_pages = _extract_text(doc.storage_path, doc.file_type)
            if not extracted_pages:
                raise ValueError("No text could be extracted from the document.")

            # 2. Chunking (Boundary-aware with overlap)
            doc.status = 'Chunking'
            db.session.commit()
            
            chunks_metadata = []
            for page_num, text in extracted_pages:
                page_chunks = chunk_text(text, max_words=600, overlap_words=100)
                for chunk_str in page_chunks:
                    chunks_metadata.append({
                        "content": chunk_str,
                        "page_number": page_num
                    })

            if not chunks_metadata:
                raise ValueError("Document yielded zero chunks after processing.")

            # Clear existing chunks (for reprocessing safely)
            DocumentChunk.query.filter_by(document_id=doc.id).delete()
            db.session.commit()

            # 3. Embedding (Delegated to embedding_service)
            doc.status = 'Embedding'
            db.session.commit()

            # Generate vectors and DB objects
            new_db_chunks = generate_and_store_embeddings(chunks_metadata)
            
            # Link chunks to document and save to DB
            for chunk in new_db_chunks:
                chunk.document_id = doc.id
                db.session.add(chunk)
            
            # Use a transaction to save all chunks at once
            db.session.commit()

            # 4. Indexed
            doc.status = 'Indexed'
            db.session.commit()

        except Exception as e:
            db.session.rollback()
            doc = Document.query.get(document_id)
            if doc:
                doc.status = 'Failed'
                doc.error_message = str(e)[:500] # Truncate long errors
                db.session.commit()
            print(f"Error processing document {document_id}: {str(e)}")

def _extract_text(file_path, file_type):
    """Returns a list of tuples: (page_number, text)"""
    extracted = []
    
    if file_type == 'pdf':
        with pymupdf.open(file_path) as pdf:
            for page_idx, page in enumerate(pdf):
                text = page.get_text()
                extracted.append((page_idx + 1, text))
                
    elif file_type == 'docx':
        doc = docx.Document(file_path)
        text = "\n".join([para.text for para in doc.paragraphs])
        extracted.append((1, text)) 
        
    elif file_type in ['txt', 'md']:
        with open(file_path, 'r', encoding='utf-8') as f:
            extracted.append((1, f.read()))
            
    return extracted