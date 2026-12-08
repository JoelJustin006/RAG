import json
import os
import re
from collections import Counter
from ..models.document import Document, DocumentChunk
from .retrieval_service import retrieve_relevant_chunks
from .ollama_service import generate_chat, get_default_generation_model, is_gemini_provider


def _tools_model() -> str:
    if is_gemini_provider():
        return get_default_generation_model()
    return os.getenv("OLLAMA_TOOLS_MODEL") or get_default_generation_model()

ACADEMIC_GROUNDING_INSTRUCTION = (
    "You are an academic study assistant. Generate the requested study material exclusively from the "
    "relevant academic content retrieved from the user's selected PDF documents.\n"
    "Treat institutional metadata, document metadata, cover-page details, accreditation, affiliation, "
    "contact information, and repeated headers or footers as non-academic information unless they are "
    "explicitly relevant to the academic subject.\n"
    "Do not invent topics, definitions, facts, examples, or answers that are not supported by the "
    "retrieved document content.\n"
    "Preserve the document's academic terminology, topic structure, and level of detail.\n"
    "If the retrieved content is insufficient to fulfil the request, clearly state that more relevant "
    "document content is required instead of generating unrelated material."
)

_EMAIL_RE = re.compile(r'\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b')
_URL_RE = re.compile(r'(?:https?://|www\.)\S+', re.IGNORECASE)
_PHONE_RE = re.compile(r'(?:\+?\d[\d\s\-]{7,14}\d|\b(?:ph|tel|mob|phone|fax)\s*[:\-]?\s*\d+)', re.IGNORECASE)
_BOILERPLATE_PHRASES_RE = re.compile(
    r'\b(?:'
    r'affiliated\s+to|accredited\s+by|naac|nba|aicte|ugc|iso\s*\d+|'
    r'autonomous\s+institute|institute\s+of\s+technology|college\s+of\s+engineering|'
    r'all\s+rights\s+reserved|copyright\s*©?|prepared\s+by|compiled\s+by|'
    r'academic\s+year|approved\s+by|pin\s*code|pincode|website\s*:|e-?mail\s*:|'
    r'vision\s+of\s+the\s+department|mission\s+of\s+the\s+department'
    r')\b',
    re.IGNORECASE,
)


_PINCODE_RE = re.compile(r'\b[A-Z\s]{3,},?\s*[A-Z\s]{3,}\s*[-–]?\s*\d{6}\b', re.IGNORECASE)


def _normalize_line_for_repeat(line):
    s = re.sub(r'\d+', '#', line.strip().lower())
    return re.sub(r'\s+', ' ', s)


def _is_boilerplate_line(line):
    s = line.strip()
    if not s:
        return False
    if _EMAIL_RE.search(s) or _URL_RE.search(s) or _PHONE_RE.search(s):
        return True
    if _BOILERPLATE_PHRASES_RE.search(s):
        # Only strip as boilerplate if it's a metadata/header line rather than a long academic sentence
        alpha_words = [w for w in s.split() if sum(c.isalpha() for c in w) >= 2]
        if len(alpha_words) <= 14:
            return True
    if _PINCODE_RE.search(s) and len(s.split()) <= 10:
        return True
    return False


def _strip_document_boilerplate(chunks):
    """
    Remove repeated multi-line headers/footers across chunks of the same document
    and strip institutional/contact metadata lines while preserving academic text.
    Works for both newly uploaded and previously indexed documents.
    """
    if not chunks:
        return []

    # 1. Detect lines that repeat across >= 40% (and at least 3) chunks
    repeated_lines = set()
    if len(chunks) >= 3:
        line_doc_freq = Counter()
        for c in chunks:
            raw = c.content if hasattr(c, "content") else c["content"]
            seen_in_chunk = set()
            for ln in raw.splitlines():
                norm = _normalize_line_for_repeat(ln)
                if 3 <= len(norm) <= 160:
                    seen_in_chunk.add(norm)
            for norm in seen_in_chunk:
                line_doc_freq[norm] += 1

        threshold = max(3, int(len(chunks) * 0.4))
        repeated_lines = {k for k, cnt in line_doc_freq.items() if cnt >= threshold}

    cleaned = []
    for c in chunks:
        raw = c.content if hasattr(c, "content") else c["content"]
        page_num = c.page_number if hasattr(c, "page_number") else c.get("page_number")
        cid = c.id if hasattr(c, "id") else c.get("id")

        kept_lines = []
        for ln in raw.splitlines():
            s = ln.strip()
            if not s:
                if kept_lines and kept_lines[-1] != "":
                    kept_lines.append("")
                continue
            if _normalize_line_for_repeat(s) in repeated_lines:
                continue
            if _is_boilerplate_line(s):
                continue
            kept_lines.append(s)

        text = "\n".join(kept_lines).strip()
        text = re.sub(r'\n{3,}', '\n\n', text)
        if text:
            cleaned.append({
                "id": cid,
                "page_number": page_num,
                "content": text,
            })
    return cleaned


def _is_boilerplate_chunk(text):
    """
    Detect chunks dominated by institutional cover-page metadata, contact details,
    or accreditation boilerplate rather than academic subject matter.
    """
    if not text or not text.strip():
        return True

    stripped = text.strip()
    contact_hits = (
        len(_EMAIL_RE.findall(stripped))
        + len(_URL_RE.findall(stripped))
        + len(_PHONE_RE.findall(stripped))
    )
    phrase_hits = len(_BOILERPLATE_PHRASES_RE.findall(stripped))

    # Count genuine explanatory sentences (sentences with >= 8 alphabetic words)
    sentences = re.split(r'[.!?]\s+|\n+', stripped)
    explanatory_sentences = 0
    for s in sentences:
        alpha_words = [w for w in s.split() if sum(c.isalpha() for c in w) >= 2]
        if len(alpha_words) >= 8 and not _BOILERPLATE_PHRASES_RE.search(s):
            explanatory_sentences += 1

    total_signals = contact_hits + phrase_hits
    if total_signals >= 3 and explanatory_sentences <= 1:
        return True
    if contact_hits >= 2 and explanatory_sentences <= 1:
        return True
    if phrase_hits >= 2 and explanatory_sentences == 0:
        return True
    return False


def _sample_chunks(chunks, max_chunks=8, max_chars_per_chunk=450):
    if len(chunks) <= max_chunks:
        selected = chunks
    else:
        step = (len(chunks) - 1) / (max_chunks - 1)
        indices = sorted({round(i * step) for i in range(max_chunks)})
        selected = [chunks[i] for i in indices]

    result = []
    for c in selected:
        raw_text = c.content if hasattr(c, "content") else c["content"]
        page_num = c.page_number if hasattr(c, "page_number") else c.get("page_number")
        cid = c.id if hasattr(c, "id") else c.get("id")
        text = raw_text.strip()
        if len(text) > max_chars_per_chunk:
            text = text[:max_chars_per_chunk].rsplit(" ", 1)[0] + "..."
        result.append({
            "id": cid,
            "page_number": page_num,
            "content": text,
        })
    return result


def get_scoped_chunks(
    doc_id,
    owner_id="default",
    scope="complete",
    page_start=None,
    page_end=None,
    section_query=None,
    max_chunks=8,
    max_chars=450,
):
    doc = Document.query.filter_by(id=int(doc_id), owner_id=owner_id).first()
    if not doc:
        raise ValueError("Document not found")
    if doc.status != "Indexed":
        raise ValueError(f"Document '{doc.original_filename}' is not indexed yet (status: {doc.status}).")

    if scope == "section" and section_query and section_query.strip():
        all_doc_chunks = (
            DocumentChunk.query.filter_by(document_id=doc.id)
            .order_by(DocumentChunk.page_number, DocumentChunk.id)
            .all()
        )
        cleaned_map = {
            c["id"]: c for c in _strip_document_boilerplate(all_doc_chunks)
        }
        retrieved = retrieve_relevant_chunks(
            section_query.strip(),
            top_k=min(max_chunks * 2, 12),
            document_id=doc.id,
            owner_id=owner_id,
        )
        academic = []
        for r in retrieved:
            cleaned_entry = cleaned_map.get(r["id"])
            if not cleaned_entry:
                continue
            if _is_boilerplate_chunk(cleaned_entry["content"]):
                continue
            academic.append({
                "id": r["id"],
                "page_number": cleaned_entry["page_number"],
                "content": cleaned_entry["content"][:max_chars] + ("..." if len(cleaned_entry["content"]) > max_chars else ""),
            })
        if not academic:
            raise ValueError(
                f"No relevant academic passages found in '{doc.original_filename}' for topic '{section_query.strip()}'."
            )
        return doc, academic[:max_chunks]

    q = DocumentChunk.query.filter_by(document_id=doc.id)
    if scope == "pages":
        if page_start:
            q = q.filter(DocumentChunk.page_number >= int(page_start))
        if page_end:
            q = q.filter(DocumentChunk.page_number <= int(page_end))

    raw_chunks = q.order_by(DocumentChunk.page_number, DocumentChunk.id).all()
    if not raw_chunks:
        raise ValueError("No text chunks found for the selected document scope.")

    cleaned_chunks = _strip_document_boilerplate(raw_chunks)
    academic_chunks = [c for c in cleaned_chunks if not _is_boilerplate_chunk(c["content"])]
    if not academic_chunks:
        raise ValueError(
            "The selected document's retrieved content does not match the requested academic material. "
            "Please verify the selected PDF or reprocess the document."
        )

    sampled = _sample_chunks(academic_chunks, max_chunks=max_chunks, max_chars_per_chunk=max_chars)
    total_chars = sum(len(c["content"]) for c in sampled)
    if total_chars < 60:
        raise ValueError(
            "The selected document's retrieved content does not match the requested academic material. "
            "Please verify the selected PDF or reprocess the document."
        )
    return doc, sampled


def get_source_preview(doc_id, owner_id="default", topic=None):
    scope = "section" if (topic and topic.strip()) else "complete"
    doc, chunks = get_scoped_chunks(
        doc_id,
        owner_id=owner_id,
        scope=scope,
        section_query=topic,
        max_chunks=6,
        max_chars=360,
    )
    all_pages = sorted({
        p for (p,) in DocumentChunk.query.with_entities(DocumentChunk.page_number)
        .filter(DocumentChunk.document_id == doc.id, DocumentChunk.page_number.isnot(None))
        .all()
    })
    outline = _extract_academic_outline(chunks)
    return {
        "document_id": doc.id,
        "document_name": doc.original_filename,
        "pages_available": len(all_pages),
        "detected_topics": outline,
        "retrieved_chunks_count": len(chunks),
        "chunks": [
            {
                "chunk_id": c.get("id"),
                "page_number": c.get("page_number"),
                "preview": c.get("content", ""),
            }
            for c in chunks
        ],
    }


def _extract_academic_outline(chunks):
    """
    Identify module/chapter/section headings from filtered academic chunks
    so the LLM sees the subject structure before reading individual excerpts.
    """
    headings = []
    seen = set()
    for c in chunks:
        text = c.get("content", "")
        for line in text.splitlines():
            s = line.strip()
            if not s or len(s) > 90 or len(s) < 4:
                continue
            if _BOILERPLATE_PHRASES_RE.search(s) or _EMAIL_RE.search(s) or _PHONE_RE.search(s):
                continue
            is_mod = bool(re.match(r'^(?:module|chapter|unit|part|section|\d+(?:\.\d+)*)\b', s, re.IGNORECASE))
            is_title = s.istitle() and len(s.split()) <= 9
            if (is_mod or is_title) and not s.endswith('.'):
                key = s.lower()
                if key not in seen:
                    seen.add(key)
                    headings.append(s)
                    if len(headings) >= 10:
                        return headings
    return headings


def _format_context(doc_name, chunks, label_prefix="Doc"):
    parts = []
    citations = []
    outline = _extract_academic_outline(chunks)
    if outline:
        parts.append(f"[{label_prefix} Detected Academic Outline: {' | '.join(outline)}]")
    for c in chunks:
        safe = c["content"].replace("<document_data>", "[document_data]").replace("</document_data>", "[/document_data]")
        parts.append(f"[{label_prefix}: {doc_name}, Page {c['page_number'] or 'N/A'}]\n<document_data>\n{safe}\n</document_data>")
        citations.append({
            "document_name": doc_name,
            "page_number": c["page_number"],
            "snippet": c["content"][:140] + ("..." if len(c["content"]) > 140 else ""),
        })
    return "\n\n".join(parts), citations


def _extract_json(raw_text):
    if not raw_text or not raw_text.strip():
        raise ValueError("The AI model returned an empty response. Please try again.")
    text = raw_text.strip()
    fence = re.search(r"```(?:json)?\s*([\s\S]*?)```", text)
    if fence:
        text = fence.group(1).strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        obj_start = text.find("{")
        obj_end = text.rfind("}")
        if obj_start != -1 and obj_end > obj_start:
            try:
                return json.loads(text[obj_start : obj_end + 1])
            except json.JSONDecodeError:
                pass
        arr_start = text.find("[")
        arr_end = text.rfind("]")
        if arr_start != -1 and arr_end > arr_start:
            try:
                return json.loads(text[arr_start : arr_end + 1])
            except json.JSONDecodeError:
                pass
        raise ValueError("The AI model returned an invalid JSON format. Please try again.")


def summarize_document(doc_id, owner_id="default", scope="complete", page_start=None, page_end=None, section_query=None, style="detailed"):
    doc, chunks = get_scoped_chunks(
        doc_id,
        owner_id=owner_id,
        scope=scope,
        page_start=page_start,
        page_end=page_end,
        section_query=section_query,
        max_chunks=8,
        max_chars=650,
    )
    context_text, citations = _format_context(doc.original_filename, chunks)

    style_instructions = {
        "short": (
            "Provide a clear, cohesive 1-2 paragraph summary explaining the core academic concepts, "
            "definitions, and purpose of the material."
        ),
        "detailed": (
            "Provide a comprehensive, well-structured academic summary using Markdown headings and subheadings "
            "following the document's topic sequence. Explain what each concept means, preserve key definitions "
            "and terminology, include relevant examples, and explain relationships between concepts."
        ),
        "bullets": (
            "Provide a structured bullet-point summary organized by academic heading, explaining key definitions, "
            "principles, distinctions, and examples."
        ),
    }

    messages = [
        {
            "role": "system",
            "content": (
                f"{ACADEMIC_GROUNDING_INSTRUCTION}\n\n"
                "Explain the academic concepts clearly rather than merely copying sentences verbatim. "
                "Always cite supporting page numbers inline as (Page X). "
                "Do not summarize institutional cover pages, accreditation, or contact details."
            ),
        },
        {
            "role": "user",
            "content": (
                f"{style_instructions.get(style, style_instructions['detailed'])}\n\n"
                f"Document: {doc.original_filename}\n\nExcerpts:\n{context_text}"
            ),
        },
    ]

    res = generate_chat(messages, model=_tools_model(), stream=False, options={"num_predict": 1000})
    return {
        "document_name": doc.original_filename,
        "scope": scope,
        "style": style,
        "summary": res["message"]["content"],
        "citations": citations,
    }


def generate_quiz(doc_id, owner_id="default", difficulty="medium", num_questions=5, topic=None):
    num_questions = max(1, min(10, int(num_questions)))
    scope = "section" if (topic and topic.strip()) else "complete"
    doc, chunks = get_scoped_chunks(
        doc_id,
        owner_id=owner_id,
        scope=scope,
        section_query=topic,
        max_chunks=7,
        max_chars=650,
    )
    context_text, citations = _format_context(doc.original_filename, chunks)

    topic_clause = f" focusing on '{topic.strip()}'" if (topic and topic.strip()) else ""
    messages = [
        {
            "role": "system",
            "content": (
                f"{ACADEMIC_GROUNDING_INSTRUCTION}\n\n"
                "Generate multiple-choice questions that test the actual academic concepts, definitions, "
                "methods, and examples taught in the excerpts. Distractors must be plausible subject-matter "
                "alternatives, and explanations must cite the supporting page.\n"
                "Return valid JSON ONLY matching this schema:\n"
                '{"questions": [{"question": "...", "options": ["A", "B", "C", "D"], "correct_index": 0, "explanation": "...", "page_number": 1}]}\n'
                "Each question must have exactly 4 options and correct_index between 0 and 3."
            ),
        },
        {
            "role": "user",
            "content": (
                f"Generate {num_questions} {difficulty}-difficulty academic multiple-choice questions"
                f"{topic_clause} from '{doc.original_filename}'.\n\nExcerpts:\n{context_text}"
            ),
        },
    ]

    res = generate_chat(
        messages,
        model=_tools_model(),
        stream=False,
        options={"num_predict": 1536, "temperature": 0.2},
        response_format="json",
    )
    parsed = _extract_json(res.get("message", {}).get("content", ""))
    raw_questions = parsed if isinstance(parsed, list) else (parsed.get("questions", []) if isinstance(parsed, dict) else [])

    questions = []
    for q in raw_questions[:num_questions]:
        if not isinstance(q, dict):
            continue
        q_text = str(q.get("question") or "").strip()
        raw_opts = q.get("options") or []
        if not q_text or not isinstance(raw_opts, list):
            continue
        options = [str(o).strip() for o in raw_opts if str(o).strip()]
        if len(options) < 2:
            continue
        try:
            idx = int(q.get("correct_index", 0))
        except (TypeError, ValueError):
            idx = 0
        idx = max(0, min(len(options) - 1, idx))
        questions.append({
            "question": q_text,
            "options": options,
            "correct_index": idx,
            "explanation": str(q.get("explanation") or "").strip(),
            "page_number": q.get("page_number"),
        })

    if not questions:
        raise ValueError("No valid academic quiz questions could be generated from this document. Please try again.")

    return {
        "document_name": doc.original_filename,
        "difficulty": difficulty,
        "questions": questions,
        "citations": citations,
    }


def generate_flashcards(doc_id, owner_id="default", num_cards=6, topic=None):
    num_cards = max(1, min(12, int(num_cards)))
    scope = "section" if (topic and topic.strip()) else "complete"
    doc, chunks = get_scoped_chunks(
        doc_id,
        owner_id=owner_id,
        scope=scope,
        section_query=topic,
        max_chunks=7,
        max_chars=650,
    )
    context_text, citations = _format_context(doc.original_filename, chunks)

    topic_clause = f" focusing on '{topic.strip()}'" if (topic and topic.strip()) else ""
    messages = [
        {
            "role": "system",
            "content": (
                f"{ACADEMIC_GROUNDING_INSTRUCTION}\n\n"
                "Create concise Q&A study flashcards testing actual academic concepts, definitions, and "
                "principles from the excerpts. Never create cards about college names, addresses, or phone numbers.\n"
                "Return valid JSON ONLY matching this schema:\n"
                '{"flashcards": [{"question": "...", "answer": "...", "page_number": 1}]}'
            ),
        },
        {
            "role": "user",
            "content": (
                f"Generate {num_cards} academic flashcards{topic_clause} from '{doc.original_filename}'.\n\n"
                f"Excerpts:\n{context_text}"
            ),
        },
    ]

    res = generate_chat(
        messages,
        model=_tools_model(),
        stream=False,
        options={"num_predict": 1200, "temperature": 0.2},
        response_format="json",
    )
    parsed = _extract_json(res.get("message", {}).get("content", ""))
    raw_cards = parsed if isinstance(parsed, list) else (parsed.get("flashcards", []) if isinstance(parsed, dict) else [])
    cards = []
    for card in raw_cards[:num_cards]:
        if not isinstance(card, dict):
            continue
        q = str(card.get("question") or "").strip()
        a = str(card.get("answer") or "").strip()
        if not q or not a:
            continue
        cards.append({
            "question": q,
            "answer": a,
            "page_number": card.get("page_number"),
            "source_document": doc.original_filename,
        })
    if not cards:
        raise ValueError("No valid flashcards could be generated from this document. Please try again.")

    return {
        "document_name": doc.original_filename,
        "flashcards": cards,
        "citations": citations,
    }


def study_assist(doc_id, owner_id="default", action="explain", topic=None, question=None, user_answer=None):
    scope = "section" if ((topic and topic.strip()) or (question and question.strip())) else "complete"
    doc, chunks = get_scoped_chunks(
        doc_id,
        owner_id=owner_id,
        scope=scope,
        section_query=topic or question,
        max_chunks=7,
        max_chars=650,
    )
    context_text, citations = _format_context(doc.original_filename, chunks)

    if action == "ask_me":
        if user_answer and question:
            prompt = (
                f"Question asked to student: {question}\n"
                f"Student's answer: {user_answer}\n\n"
                "Evaluate the student's answer strictly against the academic document excerpts. "
                "Explain what is right, what is missing, and teach the complete ideal answer citing (Page X)."
            )
        else:
            prompt = (
                "Ask the student ONE thought-provoking academic study question based on the subject matter in these excerpts "
                "(do NOT reveal the answer yet). Mention which topic and (Page X) it relates to."
            )
    elif action == "revision_notes":
        prompt = (
            f"Create structured academic revision notes for '{doc.original_filename}'"
            + (f" focusing on '{topic}'" if topic else "")
            + ". Organize with headings: definitions, clear explanations of each concept, comparisons between related "
            "ideas, examples from the text, exam-relevant key points, and a short recap, citing (Page X)."
        )
    else:  # explain
        prompt = (
            f"Teach the academic topic '{topic or 'main concepts'}' from '{doc.original_filename}' as an expert tutor:\n"
            "1. Introduce the topic and give its definition from the PDF.\n"
            "2. Explain what the concept means in clear, understandable language (do not merely copy lines).\n"
            "3. Break complex ideas into smaller parts and explain differences between related concepts.\n"
            "4. Describe terminology, tables, and examples from the PDF.\n"
            "5. Highlight exam-relevant points and end with a short recap.\n"
            "Cite supporting pages as (Page X). If part of the question is outside the excerpts, state that clearly."
        )

    messages = [
        {
            "role": "system",
            "content": (
                f"{ACADEMIC_GROUNDING_INSTRUCTION}\n\n"
                "Act as a knowledgeable academic tutor who teaches and explains what the PDF content means, "
                "rather than only copying raw sentences. Cite supporting page numbers as (Page X)."
            ),
        },
        {"role": "user", "content": f"{prompt}\n\nExcerpts:\n{context_text}"},
    ]

    res = generate_chat(messages, model=_tools_model(), stream=False, options={"num_predict": 950})
    return {
        "document_name": doc.original_filename,
        "action": action,
        "content": res["message"]["content"],
        "citations": citations,
    }


def compare_documents(doc_id_1, doc_id_2, owner_id="default"):
    if int(doc_id_1) == int(doc_id_2):
        raise ValueError("Please select two different documents to compare.")

    doc1, chunks1 = get_scoped_chunks(doc_id_1, owner_id=owner_id, scope="complete", max_chunks=5, max_chars=520)
    doc2, chunks2 = get_scoped_chunks(doc_id_2, owner_id=owner_id, scope="complete", max_chunks=5, max_chars=520)

    ctx1, cit1 = _format_context(doc1.original_filename, chunks1, label_prefix="Doc A")
    ctx2, cit2 = _format_context(doc2.original_filename, chunks2, label_prefix="Doc B")

    messages = [
        {
            "role": "system",
            "content": (
                f"{ACADEMIC_GROUNDING_INSTRUCTION}\n\n"
                "Compare Document A and Document B on their actual academic topics, definitions, explanations, "
                "examples, and module coverage—never on institutional names, affiliations, or contact details.\n"
                "Organize your response with these exact markdown headings:\n"
                "## Similarities\n## Differences\n## Common Topics\n## Contradictory Information\n## Important Missing Information\n"
                "If no contradictions exist in the excerpts, state that explicitly. Cite document names and (Page X)."
            ),
        },
        {
            "role": "user",
            "content": (
                f"Document A: {doc1.original_filename}\n{ctx1}\n\n"
                f"Document B: {doc2.original_filename}\n{ctx2}"
            ),
        },
    ]

    res = generate_chat(messages, model=_tools_model(), stream=False, options={"num_predict": 1050})
    return {
        "doc_1": {"id": doc1.id, "name": doc1.original_filename},
        "doc_2": {"id": doc2.id, "name": doc2.original_filename},
        "comparison": res["message"]["content"],
        "citations": cit1 + cit2,
    }
