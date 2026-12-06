from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from ..services.retrieval_service import search_documents
from .auth import get_authenticated_owner_id
from ..services.ollama_service import (
    OllamaError,
    OllamaUnavailableError,
    ModelNotFoundError,
)

search_bp = Blueprint("search", __name__)


@search_bp.route("/api/search", methods=["GET", "POST"])
@jwt_required()
def search():
    if request.method == "POST":
        data = request.get_json(silent=True) or {}
    else:
        data = request.args

    query = (data.get("query") or data.get("q") or "").strip()
    if not query:
        return jsonify({"error": "Search query is required"}), 400

    mode = (data.get("mode") or "semantic").lower()
    if mode not in ("semantic", "keyword"):
        return jsonify({"error": "mode must be 'semantic' or 'keyword'"}), 400

    document_id = data.get("document_id") or None
    collection_id = data.get("collection_id") or None
    file_type = data.get("file_type") or None
    page = data.get("page") or 1
    per_page = data.get("per_page") or 10
    owner_id = get_authenticated_owner_id()

    try:
        payload = search_documents(
            query=query,
            mode=mode,
            document_id=document_id,
            collection_id=collection_id,
            file_type=file_type,
            owner_id=owner_id,
            page=page,
            per_page=per_page,
        )
        return jsonify(payload), 200
    except OllamaUnavailableError as e:
        return jsonify({"error": str(e)}), 503
    except ModelNotFoundError as e:
        return jsonify({"error": str(e)}), 404
    except OllamaError as e:
        return jsonify({"error": str(e)}), 502
    except Exception as e:
        return jsonify({"error": f"Search failed: {str(e)}"}), 500
