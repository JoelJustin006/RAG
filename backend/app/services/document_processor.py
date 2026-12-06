import os
import threading
import pymupdf
import docx
import re
from flask import current_app
from ..extensions import db
from ..models.document import Document, DocumentChunk
from ..models.settings import AppSettings
from .chunker import chunk_text
from .embedding_service import generate_and_store_embeddings

def process_document_async(document_id, app_context):
    thread = threading.Thread(target=_process_pipeline, args=(document_id, app_context))
    thread.daemon = True
    thread.start()

def _process_pipeline(document_id, app):
    with app.app_context():
        doc = Document.query.get(document_id)
        if not doc: return

        try:
            doc.status = 'Extracting'
            db.session.commit()

            extracted_pages = _extract_text(doc.storage_path, doc.file_type)
            if not extracted_pages:
                raise ValueError("No text could be extracted from the document.")

            doc.status = 'Chunking'
            db.session.commit()

            settings = AppSettings.query.filter_by(owner_id=doc.owner_id).first()
            max_words = settings.chunk_size if settings else 600
            overlap_words = settings.chunk_overlap if settings else 100
            
            chunks_metadata = []
            for page_num, text in extracted_pages:
                page_chunks = chunk_text(text, max_words=max_words, overlap_words=overlap_words)
                for chunk_str in page_chunks:
                    chunks_metadata.append({
                        "content": chunk_str,
                        "page_number": page_num
                    })

            if not chunks_metadata:
                raise ValueError("Document yielded zero chunks after processing.")

            DocumentChunk.query.filter_by(document_id=doc.id).delete()
            db.session.commit()

            doc.status = 'Embedding'
            db.session.commit()

            new_db_chunks = generate_and_store_embeddings(chunks_metadata)
            
            for chunk in new_db_chunks:
                chunk.document_id = doc.id
                db.session.add(chunk)
            
            db.session.commit()

            doc.status = 'Indexed'
            db.session.commit()

        except Exception as e:
            db.session.rollback()
            doc = Document.query.get(document_id)
            if doc:
                doc.status = 'Failed'
                doc.error_message = str(e)[:500]
                db.session.commit()
            print(f"Error processing document {document_id}: {str(e)}")

def clean_text(text):
    """Removes boilerplate headers, page numbers, and excessive whitespace."""
    # Remove "Annexure II", "Annexure A", etc.
    text = re.sub(r'(?i)annexure\s+[ivxlcdm]+', '', text)
    # Remove isolated numbers on a line (page numbers)
    text = re.sub(r'(?m)^\s*\d+\s*$', '', text)
    # Remove repetitive formatting lines (like '---' or '***')
    text = re.sub(r'(?m)^[\-\*\=\_]{3,}$', '', text)
    # Replace multiple newlines with a single newline
    text = re.sub(r'\n{2,}', '\n', text)
    return text.strip()

def _extract_text(file_path, file_type):
    extracted = []
    
    if file_type == 'pdf':
        with pymupdf.open(file_path) as pdf:
            for page_idx, page in enumerate(pdf):
                raw_text = page.get_text()
                cleaned = clean_text(raw_text)
                if cleaned:
                    extracted.append((page_idx + 1, cleaned))
                
    elif file_type == 'docx':
        doc = docx.Document(file_path)
        raw_text = "\n".join([para.text for para in doc.paragraphs])
        cleaned = clean_text(raw_text)
        if cleaned:
            extracted.append((1, cleaned)) 
        
    elif file_type in ['txt', 'md']:
        with open(file_path, 'r', encoding='utf-8') as f:
            raw_text = f.read()
            cleaned = clean_text(raw_text)
            if cleaned:
                extracted.append((1, cleaned))
            
    return extracted