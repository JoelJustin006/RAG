from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required
from ..extensions import limiter
from ..services import ai_tools_service
from .auth import get_authenticated_owner_id
from ..services.ollama_service import (
    OllamaError,
    OllamaTimeoutError,
    OllamaRateLimitError,
    OllamaAuthError,
    OllamaInvalidRequestError,
    OllamaUnavailableError,
    ModelNotFoundError,
)

tools_bp = Blueprint("tools", __name__)


def _owner():
    return get_authenticated_owner_id()


def _handle_error(e):
    if isinstance(e, (ValueError, OllamaInvalidRequestError)):
        return jsonify({"error": str(e)}), 400
    if isinstance(e, OllamaRateLimitError):
        return jsonify({"error": str(e)}), 429
    if isinstance(e, OllamaTimeoutError):
        return jsonify({"error": str(e)}), 504
    if isinstance(e, OllamaUnavailableError):
        return jsonify({"error": str(e)}), 503
    if isinstance(e, ModelNotFoundError):
        return jsonify({"error": str(e)}), 404
    if isinstance(e, (OllamaAuthError, OllamaError)):
        return jsonify({"error": str(e)}), 502
    return jsonify({"error": f"Tool execution failed: {str(e)}"}), 500


@tools_bp.get("/api/tools/source-preview")
@jwt_required()
def source_preview():
    doc_id = request.args.get("document_id")
    if not doc_id:
        return jsonify({"error": "document_id is required"}), 400
    try:
        res = ai_tools_service.get_source_preview(
            doc_id=doc_id,
            owner_id=_owner(),
            topic=request.args.get("topic"),
        )
        return jsonify(res), 200
    except Exception as e:
        return _handle_error(e)


@tools_bp.post("/api/tools/summarize")
@jwt_required()
@limiter.limit("20 per minute")
def summarize():
    data = request.get_json(silent=True) or {}
    doc_id = data.get("document_id")
    if not doc_id:
        return jsonify({"error": "document_id is required"}), 400
    try:
        res = ai_tools_service.summarize_document(
            doc_id=doc_id,
            owner_id=_owner(),
            scope=data.get("scope", "complete"),
            page_start=data.get("page_start"),
            page_end=data.get("page_end"),
            section_query=data.get("section_query"),
            style=data.get("style", "detailed"),
        )
        return jsonify(res), 200
    except Exception as e:
        return _handle_error(e)


@tools_bp.post("/api/tools/quiz")
@jwt_required()
@limiter.limit("20 per minute")
def quiz():
    data = request.get_json(silent=True) or {}
    doc_id = data.get("document_id")
    if not doc_id:
        return jsonify({"error": "document_id is required"}), 400
    try:
        res = ai_tools_service.generate_quiz(
            doc_id=doc_id,
            owner_id=_owner(),
            difficulty=data.get("difficulty", "medium"),
            num_questions=data.get("num_questions", 5),
            topic=data.get("topic"),
        )
        return jsonify(res), 200
    except Exception as e:
        return _handle_error(e)


@tools_bp.post("/api/tools/flashcards")
@jwt_required()
@limiter.limit("20 per minute")
def flashcards():
    data = request.get_json(silent=True) or {}
    doc_id = data.get("document_id")
    if not doc_id:
        return jsonify({"error": "document_id is required"}), 400
    try:
        res = ai_tools_service.generate_flashcards(
            doc_id=doc_id,
            owner_id=_owner(),
            num_cards=data.get("num_cards", 6),
            topic=data.get("topic"),
        )
        return jsonify(res), 200
    except Exception as e:
        return _handle_error(e)


@tools_bp.post("/api/tools/study")
@jwt_required()
@limiter.limit("20 per minute")
def study():
    data = request.get_json(silent=True) or {}
    doc_id = data.get("document_id")
    if not doc_id:
        return jsonify({"error": "document_id is required"}), 400
    try:
        res = ai_tools_service.study_assist(
            doc_id=doc_id,
            owner_id=_owner(),
            action=data.get("action", "explain"),
            topic=data.get("topic"),
            question=data.get("question"),
            user_answer=data.get("user_answer"),
        )
        return jsonify(res), 200
    except Exception as e:
        return _handle_error(e)


@tools_bp.post("/api/tools/compare")
@jwt_required()
@limiter.limit("20 per minute")
def compare():
    data = request.get_json(silent=True) or {}
    doc_1 = data.get("document_id_1")
    doc_2 = data.get("document_id_2")
    if not doc_1 or not doc_2:
        return jsonify({"error": "document_id_1 and document_id_2 are required"}), 400
    try:
        res = ai_tools_service.compare_documents(
            doc_id_1=doc_1,
            doc_id_2=doc_2,
            owner_id=_owner(),
        )
        return jsonify(res), 200
    except Exception as e:
        return _handle_error(e)
