from sqlalchemy import text
from ..extensions import db
from .ollama_service import generate_embedding, get_default_embedding_model

def retrieve_relevant_chunks(
    query,
    top_k=5,
    document_id=None,
    collection_id=None,
    owner_id="default",
    similarity_threshold=0.0,
):
    try:
        # 1. Embed the question using the active provider's embedding model
        embed_model = get_default_embedding_model()
        query_vector = generate_embedding(query, model=embed_model)
        
        # Format vector for pgvector correctly: '[...]'
        vector_str = f"[{','.join(map(str, query_vector))}]"
        
        # 2. Build Query
        sql_query = """
            SELECT dc.id, dc.content, dc.page_number, dc.document_id, d.original_filename,
                   1 - (dc.embedding <=> CAST(:query_vector AS vector)) AS similarity
            FROM document_chunks dc
            JOIN documents d ON dc.document_id = d.id
        """

        if collection_id and not document_id:
            sql_query += """
            JOIN collection_documents cd ON cd.document_id = d.id
            JOIN collections c ON c.id = cd.collection_id
            """

        sql_query += """
            WHERE dc.embedding IS NOT NULL
              AND d.owner_id = :owner_id
        """
        
        params = {
            "query_vector": vector_str,
            "top_k": top_k,
            "owner_id": owner_id,
        }

        if document_id:
            sql_query += " AND dc.document_id = :document_id"
            params["document_id"] = int(document_id)
        elif collection_id:
            sql_query += " AND cd.collection_id = :collection_id AND c.owner_id = :owner_id"
            params["collection_id"] = int(collection_id)

        # Order and limit
        sql_query += """
            ORDER BY dc.embedding <=> CAST(:query_vector AS vector)
            LIMIT :top_k;
        """
        
        result = db.session.execute(text(sql_query), params).fetchall()
        
        chunks = []
        for row in result:
            similarity = float(row.similarity)
            if similarity_threshold > 0 and similarity < similarity_threshold:
                continue
            chunks.append({
                "id": row.id,
                "content": row.content,
                "page_number": row.page_number,
                "document_id": row.document_id,
                "document_name": row.original_filename,
                "similarity": similarity
            })
            
        return chunks
    except Exception as e:
        print(f"Retrieval failed: {str(e)}")
        raise e


def search_documents(
    query,
    mode="semantic",
    document_id=None,
    collection_id=None,
    file_type=None,
    owner_id="default",
    page=1,
    per_page=10,
):
    page = max(1, int(page))
    per_page = max(1, min(50, int(per_page)))
    offset = (page - 1) * per_page

    joins = """
        FROM document_chunks dc
        JOIN documents d ON dc.document_id = d.id
    """
    where_clauses = ["d.owner_id = :owner_id", "d.status = 'Indexed'"]
    params = {
        "owner_id": owner_id,
        "limit": per_page,
        "offset": offset,
    }

    if collection_id:
        joins += """
            JOIN collection_documents cd ON cd.document_id = d.id
            JOIN collections c ON c.id = cd.collection_id
        """
        where_clauses.append("cd.collection_id = :collection_id")
        where_clauses.append("c.owner_id = :owner_id")
        params["collection_id"] = int(collection_id)

    if document_id:
        where_clauses.append("dc.document_id = :document_id")
        params["document_id"] = int(document_id)

    if file_type and file_type != "all":
        where_clauses.append("LOWER(d.file_type) = LOWER(:file_type)")
        params["file_type"] = file_type

    if mode == "keyword":
        where_clauses.append(
            "(dc.content ILIKE :like_query OR to_tsvector('english', dc.content) @@ plainto_tsquery('english', :query))"
        )
        params["query"] = query
        params["like_query"] = f"%{query}%"
        where_sql = " AND ".join(where_clauses)

        count_sql = f"SELECT COUNT(*) {joins} WHERE {where_sql}"
        total = int(db.session.execute(text(count_sql), params).scalar() or 0)

        data_sql = f"""
            SELECT dc.id, dc.content, dc.page_number, dc.document_id,
                   d.original_filename, d.file_type, d.file_size, d.created_at,
                   GREATEST(
                       ts_rank_cd(to_tsvector('english', dc.content), plainto_tsquery('english', :query)),
                       CASE WHEN dc.content ILIKE :like_query THEN 0.5 ELSE 0.0 END
                   ) AS similarity
            {joins}
            WHERE {where_sql}
            ORDER BY similarity DESC, dc.document_id ASC, dc.page_number ASC, dc.id ASC
            LIMIT :limit OFFSET :offset
        """
        rows = db.session.execute(text(data_sql), params).fetchall()
    else:
        query_vector = generate_embedding(query, model=get_default_embedding_model())
        params["query_vector"] = f"[{','.join(map(str, query_vector))}]"
        where_clauses.append("dc.embedding IS NOT NULL")
        where_sql = " AND ".join(where_clauses)

        count_sql = f"SELECT COUNT(*) {joins} WHERE {where_sql}"
        total = int(db.session.execute(text(count_sql), params).scalar() or 0)

        data_sql = f"""
            SELECT dc.id, dc.content, dc.page_number, dc.document_id,
                   d.original_filename, d.file_type, d.file_size, d.created_at,
                   1 - (dc.embedding <=> CAST(:query_vector AS vector)) AS similarity
            {joins}
            WHERE {where_sql}
            ORDER BY dc.embedding <=> CAST(:query_vector AS vector)
            LIMIT :limit OFFSET :offset
        """
        rows = db.session.execute(text(data_sql), params).fetchall()

    results = []
    for row in rows:
        score = float(row.similarity) if row.similarity is not None else 0.0
        results.append({
            "chunk_id": row.id,
            "document_id": row.document_id,
            "document_name": row.original_filename,
            "file_type": row.file_type,
            "file_size": row.file_size,
            "created_at": row.created_at.isoformat() if row.created_at else None,
            "page_number": row.page_number,
            "content": row.content,
            "relevance_score": round(max(0.0, score), 4),
        })

    total_pages = max(1, (total + per_page - 1) // per_page) if total > 0 else 0
    return {
        "query": query,
        "mode": mode,
        "page": page,
        "per_page": per_page,
        "total": total,
        "total_pages": total_pages,
        "results": results,
    }