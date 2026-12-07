import os
import re
import threading
import pymupdf
import docx
from collections import Counter
from ..extensions import db
from ..models.document import Document, DocumentChunk
from ..models.settings import AppSettings
from .chunker import chunk_text
from .embedding_service import generate_and_store_embeddings
from .storage_service import local_file_for_processing


def process_document_async(document_id, app_context):
    thread = threading.Thread(target=_process_pipeline, args=(document_id, app_context))
    thread.daemon = True
    thread.start()


def _process_pipeline(document_id, app):
    with app.app_context():
        doc = Document.query.get(document_id)
        if not doc:
            return

        try:
            doc.status = 'Extracting'
            db.session.commit()

            with local_file_for_processing(doc.storage_path, doc.file_type) as local_path:
                extracted_pages = _extract_text(local_path, doc.file_type)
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
                        "page_number": page_num,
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


def _normalize_edge_line(line):
    """Normalize a header/footer candidate line by collapsing digits and whitespace."""
    s = re.sub(r'\d+', '#', line.strip().lower())
    return re.sub(r'\s+', ' ', s)


def _strip_repeated_headers_footers(pages):
    """
    Detect and remove lines that repeat in the top/bottom 2 lines across >=50% of pages
    in multi-page PDFs (e.g., repeated institutional headers, page numbers, footers).
    """
    if len(pages) < 3:
        return pages

    edge_counts = Counter()
    for _, text in pages:
        lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
        if not lines:
            continue
        candidates = set()
        for ln in lines[:10] + lines[-6:]:
            norm = _normalize_edge_line(ln)
            if 3 <= len(norm) <= 160:
                candidates.add(norm)
        for c in candidates:
            edge_counts[c] += 1

    threshold = max(2, int(len(pages) * 0.5))
    repeated = {k for k, cnt in edge_counts.items() if cnt >= threshold}
    if not repeated:
        return pages

    cleaned_pages = []
    for page_num, text in pages:
        lines = text.splitlines()
        kept = []
        non_empty_indices = [i for i, ln in enumerate(lines) if ln.strip()]
        edge_indices = set(non_empty_indices[:10] + non_empty_indices[-6:])
        for idx, ln in enumerate(lines):
            if idx in edge_indices and _normalize_edge_line(ln) in repeated:
                continue
            kept.append(ln)
        joined = "\n".join(kept).strip()
        if joined:
            cleaned_pages.append((page_num, joined))
    return cleaned_pages


def clean_text(text):
    """Removes isolated page numbers and formatting rules while preserving paragraphs, headings, and lists."""
    # Remove isolated page numbers / "Page X of Y" lines
    text = re.sub(r'(?im)^\s*(?:page\s+\d+(?:\s+of\s+\d+)?|\d+)\s*$', '', text)
    # Remove repetitive horizontal rule lines (---, ***, ===, ___)
    text = re.sub(r'(?m)^[\-\*\=\_]{3,}\s*$', '', text)
    # Normalize trailing spaces per line
    text = re.sub(r'[ \t]+\n', '\n', text)
    # Preserve paragraph breaks while collapsing 3+ blank lines
    text = re.sub(r'\n{3,}', '\n\n', text)
    return text.strip()


def _extract_pdf_page_text(page):
    """Extract text blocks in reading order (handles multi-column academic layouts)."""
    blocks = page.get_text("blocks", sort=True)
    if blocks:
        parts = []
        for b in blocks:
            # b[6] == 0 indicates a text block (1 = image block)
            if len(b) >= 7 and b[6] == 0 and b[4] and b[4].strip():
                parts.append(b[4].strip())
        if parts:
            return "\n\n".join(parts)
    return page.get_text("text", sort=True) or ""


def _extract_text(file_path, file_type):
    extracted = []

    if file_type == 'pdf':
        with pymupdf.open(file_path) as pdf:
            for page_idx, page in enumerate(pdf):
                raw_text = _extract_pdf_page_text(page)
                cleaned = clean_text(raw_text)
                if cleaned:
                    extracted.append((page_idx + 1, cleaned))

            # If scanned/image-only PDF yielded almost no text, attempt OCR if available
            alpha_count = sum(sum(c.isalpha() for c in t) for _, t in extracted)
            if alpha_count < 50:
                ocr_pages = []
                for page_idx, page in enumerate(pdf):
                    try:
                        tp = page.get_textpage_ocr(flags=0, full=True)
                        raw_ocr = page.get_text("text", textpage=tp)
                        cleaned_ocr = clean_text(raw_ocr)
                        if cleaned_ocr:
                            ocr_pages.append((page_idx + 1, cleaned_ocr))
                    except Exception:
                        break
                if sum(sum(c.isalpha() for c in t) for _, t in ocr_pages) > alpha_count:
                    extracted = ocr_pages

        extracted = _strip_repeated_headers_footers(extracted)
        if sum(sum(c.isalpha() for c in t) for _, t in extracted) < 30:
            raise ValueError(
                "This PDF appears to be scanned or image-based with no extractable academic text."
            )

    elif file_type == 'docx':
        doc = docx.Document(file_path)
        blocks = [para.text.strip() for para in doc.paragraphs if para.text.strip()]
        for table in doc.tables:
            for row in table.rows:
                row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_text:
                    blocks.append(row_text)
        raw_text = "\n\n".join(blocks)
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
