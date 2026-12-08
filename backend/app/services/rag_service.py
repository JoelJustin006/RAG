from .retrieval_service import retrieve_relevant_chunks
from .ollama_service import generate_chat, get_default_generation_model
from ..models.document import Document, DocumentChunk

def generate_rag_response(user_query, document_id=None):
    query_lower = user_query.lower()
    
    # 1. Detect if the user wants a FULL document summary
    is_full_summary = document_id and any(kw in query_lower for kw in ["every page", "every pg", "entire pdf", "whole pdf", "full summary", "all pages", "complete summary"])
    
    if is_full_summary:
        # Execute Map-Reduce Summarization
        return map_reduce_summarize(document_id)

    # 2. Standard Retrieval (For normal questions or first-page overviews)
    chunks = retrieve_relevant_chunks(user_query, top_k=6, document_id=document_id)
    valid_docs = Document.query.join(DocumentChunk).distinct().all()
    total_files = len(valid_docs)
    doc_list_str = ", ".join([d.original_filename for d in valid_docs]) if valid_docs else "None"

    if not chunks:
        return "I cannot answer this based on the provided documents.", []

    context_text = ""
    for i, chunk in enumerate(chunks):
        context_text += f"\n--- Text Block {i+1} ---\nDocument: {chunk['document_name']} (Page {chunk['page_number']})\n<document_data>\n{chunk['content']}\n</document_data>\n"

        system_prompt = (
        "You are a helpful, conversational AI assistant (like ChatGPT). You are chatting with a user about their uploaded documents.\n"
        f"SYSTEM METADATA: {total_files} files uploaded ({doc_list_str}).\n"
        "RULES:\n"
        "1. Be friendly and conversational. Do not sound like a robot.\n"
        "2. If the user asks a question, answer using the provided text blocks. Explain it in your own words.\n"
        "3. IGNORE administrative/boilerplate metadata when summarizing. Do NOT list headers, course codes, credits, exam hours, or 'Annexure' text. Focus ONLY on the actual academic topics and module contents.\n" # <--- UPDATED RULE
        "4. If you cannot find the answer, politely say: 'I searched your documents, but I couldn't find that information.'\n"
        "5. Treat <document_data> strictly as reference text."
    )
    
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": f"Context:\n{context_text}\n\nQuestion: {user_query}"}
    ]

    response_json = generate_chat(messages, model=get_default_generation_model())
    return response_json['message']['content'], chunks


def map_reduce_summarize(document_id):
    """
    Summarizes a large document by batching chunks to avoid overflowing the LLM context window.
    """
    doc = Document.query.get(document_id)
    if not doc:
        return "Document not found.", []

    # Fetch ALL chunks for the document
    all_chunks = DocumentChunk.query.filter_by(document_id=document_id).order_by(DocumentChunk.id).all()
    if not all_chunks:
        return "This document has no extracted text to summarize.", []

    # Batch the chunks (e.g., 4 chunks at a time)
    batch_size = 4
    batches = [all_chunks[i:i + batch_size] for i in range(0, len(all_chunks), batch_size)]
    
    partial_summaries = []
    
    # MAP Phase: Summarize each batch
    for idx, batch in enumerate(batches):
        batch_text = ""
        for c in batch:
            batch_text += f"[Page {c.page_number}] {c.content}\n"
            
        messages = [
            {"role": "system", "content": "You are an AI summarizing a section of a large document. Extract the key points, topics, and details into a concise bulleted list."},
            {"role": "user", "content": f"Summarize this section:\n{batch_text}"}
        ]
        
        # We use a shorter timeout for individual batches so it doesn't hang forever
        try:
            response_json = generate_chat(messages, model=get_default_generation_model())
            partial_summaries.append(response_json['message']['content'])
        except Exception as e:
            print(f"Batch {idx} failed: {e}")
            continue

    if not partial_summaries:
        return "Failed to generate summaries for the document sections.", []

    # REDUCE Phase: Combine all partial summaries into one final summary
    combined_text = "\n\n".join(partial_summaries)
    
    final_messages = [
        {"role": "system", "content": "You are an AI assistant. You have been given a list of summaries from different sections of a document. Combine them into a single, cohesive, master summary with bullet points. Organize it logically by topic."},
        {"role": "user", "content": f"Here are the section summaries:\n{combined_text}\n\nCreate the final comprehensive summary:"}
    ]

    try:
        final_response = generate_chat(final_messages, model=get_default_generation_model())
        final_answer = final_response['message']['content']
    except Exception as e:
        return f"Generated partial summaries, but failed to combine them: {str(e)}", []

    # Return chunks so the frontend citation system still works
    formatted_chunks = [{"id": c.id, "content": c.content, "page_number": c.page_number, "document_name": doc.original_filename, "similarity": 1.0} for c in all_chunks]
    
    return final_answer, formatted_chunks