import json
import re
from ..models.document import Document, DocumentChunk
from .retrieval_service import retrieve_relevant_chunks
from .ollama_service import generate_chat

DEFAULT_MODEL = "llama3.2:3b"


def _sample_chunks(chunks, max_chunks=8, max_chars_per_chunk=450):
    if len(chunks) <= max_chunks:
        selected = chunks
    else:
        step = (len(chunks) - 1) / (max_chunks - 1)
        indices = sorted({round(i * step) for i in range(max_chunks)})
        selected = [chunks[i] for i in indices]

    result = []
    for c in selected:
        text = c.content.strip()
        if len(text) > max_chars_per_chunk:
            text = text[:max_chars_per_chunk].rsplit(" ", 1)[0] + "..."
        result.append({
            "id": c.id,
            "page_number": c.page_number,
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
        retrieved = retrieve_relevant_chunks(
            section_query.strip(),
            top_k=min(max_chunks, 5),
            document_id=doc.id,
            owner_id=owner_id,
        )
        if not retrieved:
            raise ValueError(
                f"No relevant passages found in '{doc.original_filename}' for topic '{section_query.strip()}'."
            )
        chunks = [
            {
                "id": r["id"],
                "page_number": r["page_number"],
                "content": r["content"][:max_chars] + ("..." if len(r["content"]) > max_chars else ""),
            }
            for r in retrieved
        ]
        return doc, chunks

    q = DocumentChunk.query.filter_by(document_id=doc.id)
    if scope == "pages":
        if page_start:
            q = q.filter(DocumentChunk.page_number >= int(page_start))
        if page_end:
            q = q.filter(DocumentChunk.page_number <= int(page_end))

    raw_chunks = q.order_by(DocumentChunk.page_number, DocumentChunk.id).all()
    if not raw_chunks:
        raise ValueError("No text chunks found for the selected document scope.")

    return doc, _sample_chunks(raw_chunks, max_chunks=max_chunks, max_chars_per_chunk=max_chars)


def _format_context(doc_name, chunks, label_prefix="Doc"):
    parts = []
    citations = []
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
        max_chars=420,
    )
    context_text, citations = _format_context(doc.original_filename, chunks)

    style_instruction = {
        "short": "Write a concise 1-paragraph summary (3-5 sentences) capturing the core purpose and main topics.",
        "detailed": "Write a well-structured, detailed summary organized by topic with clear headings and page citations like (Page X).",
        "bullets": "Write a clear bullet-point summary covering all key topics, concepts, and details, citing (Page X) where applicable.",
    }.get(style, "Write a clear, structured summary citing (Page X).")

    messages = [
        {
            "role": "system",
            "content": (
                "You are an academic & technical document summarizer. "
                "Base your summary strictly on the provided document excerpts. "
                "Cite page numbers like (Page X) when referencing specific points. "
                "Do not invent information not present in the excerpts."
            ),
        },
        {
            "role": "user",
            "content": f"Document: {doc.original_filename}\nStyle: {style_instruction}\n\nExcerpts:\n{context_text}",
        },
    ]

    res = generate_chat(messages, model=DEFAULT_MODEL, stream=False, options={"num_predict": 700})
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
        max_chunks=6,
        max_chars=450,
    )
    context_text, citations = _format_context(doc.original_filename, chunks)

    messages = [
        {
            "role": "system",
            "content": (
                "You are a strict educational quiz generator. Generate multiple-choice questions "
                "grounded ONLY in the provided document excerpts. "
                "Return valid JSON ONLY matching this schema:\n"
                '{"questions": [{"question": "...", "options": ["A", "B", "C", "D"], "correct_index": 0, "explanation": "...", "page_number": 1}]}\n'
                "Each question must have exactly 4 options and correct_index between 0 and 3."
            ),
        },
        {
            "role": "user",
            "content": (
                f"Generate {num_questions} {difficulty}-difficulty multiple-choice questions "
                f"from '{doc.original_filename}'.\n\nExcerpts:\n{context_text}"
            ),
        },
    ]

    res = generate_chat(
        messages,
        model=DEFAULT_MODEL,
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
        raise ValueError("No valid quiz questions could be generated from this document. Please try again.")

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
        max_chunks=6,
        max_chars=450,
    )
    context_text, citations = _format_context(doc.original_filename, chunks)

    messages = [
        {
            "role": "system",
            "content": (
                "You are a study flashcard generator. Create concise Q&A flashcards grounded ONLY "
                "in the provided document excerpts. Return valid JSON ONLY matching this schema:\n"
                '{"flashcards": [{"question": "...", "answer": "...", "page_number": 1}]}'
            ),
        },
        {
            "role": "user",
            "content": f"Generate {num_cards} flashcards from '{doc.original_filename}'.\n\nExcerpts:\n{context_text}",
        },
    ]

    res = generate_chat(
        messages,
        model=DEFAULT_MODEL,
        stream=False,
        options={"num_predict": 1024, "temperature": 0.2},
        response_format="json",
    )
    parsed = _extract_json(res["message"]["content"])
    cards = parsed.get("flashcards", [])[:num_cards]
    for card in cards:
        card["source_document"] = doc.original_filename
    return {
        "document_name": doc.original_filename,
        "flashcards": cards,
        "citations": citations,
    }


def study_assist(doc_id, owner_id="default", action="explain", topic=None, question=None, user_answer=None):
    scope = "section" if (topic and topic.strip()) else "complete"
    doc, chunks = get_scoped_chunks(
        doc_id,
        owner_id=owner_id,
        scope=scope,
        section_query=topic or question,
        max_chunks=6,
        max_chars=450,
    )
    context_text, citations = _format_context(doc.original_filename, chunks)

    if action == "ask_me":
        if user_answer and question:
            prompt = (
                f"Question asked to student: {question}\n"
                f"Student's answer: {user_answer}\n\n"
                "Evaluate the student's answer strictly against the document excerpts. "
                "Tell them what is right, what is missing, and provide the ideal answer citing (Page X)."
            )
        else:
            prompt = (
                "Ask the student ONE thought-provoking study question based on these excerpts "
                "(do NOT reveal the answer yet). Mention which topic/page it relates to."
            )
    elif action == "revision_notes":
        prompt = (
            f"Create structured revision notes for '{doc.original_filename}'"
            + (f" focusing on '{topic}'" if topic else "")
            + ". Include key concepts, definitions, and bullet takeaways with (Page X) citations."
        )
    else:  # explain
        prompt = (
            f"Explain the concept '{topic or 'main topics'}' from '{doc.original_filename}' "
            "in clear, easy-to-understand terms grounded in the excerpts, citing (Page X)."
        )

    messages = [
        {
            "role": "system",
            "content": (
                "You are an interactive study tutor. Ground every explanation, question, and evaluation "
                "strictly in the provided document excerpts and cite page numbers like (Page X)."
            ),
        },
        {"role": "user", "content": f"{prompt}\n\nExcerpts:\n{context_text}"},
    ]

    res = generate_chat(messages, model=DEFAULT_MODEL, stream=False, options={"num_predict": 700})
    return {
        "document_name": doc.original_filename,
        "action": action,
        "content": res["message"]["content"],
        "citations": citations,
    }


def compare_documents(doc_id_1, doc_id_2, owner_id="default"):
    if int(doc_id_1) == int(doc_id_2):
        raise ValueError("Please select two different documents to compare.")

    doc1, chunks1 = get_scoped_chunks(doc_id_1, owner_id=owner_id, scope="complete", max_chunks=5, max_chars=360)
    doc2, chunks2 = get_scoped_chunks(doc_id_2, owner_id=owner_id, scope="complete", max_chunks=5, max_chars=360)

    ctx1, cit1 = _format_context(doc1.original_filename, chunks1, label_prefix="Doc A")
    ctx2, cit2 = _format_context(doc2.original_filename, chunks2, label_prefix="Doc B")

    messages = [
        {
            "role": "system",
            "content": (
                "You are a precise document comparison analyst. Compare Document A and Document B "
                "strictly using the provided excerpts. Organize your response with these exact markdown headings:\n"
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

    res = generate_chat(messages, model=DEFAULT_MODEL, stream=False, options={"num_predict": 900})
    return {
        "doc_1": {"id": doc1.id, "name": doc1.original_filename},
        "doc_2": {"id": doc2.id, "name": doc2.original_filename},
        "comparison": res["message"]["content"],
        "citations": cit1 + cit2,
    }
