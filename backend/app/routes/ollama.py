from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required
from ..services import ollama_service

ollama_bp = Blueprint("ollama", __name__)

@ollama_bp.get("/api/ollama/status")
@jwt_required()
def get_status():
    is_running = ollama_service.check_status()
    llm_provider = ollama_service.get_active_llm_provider()
    if ollama_service.is_gemini_llm_provider():
        return jsonify({
            "status": "ok" if is_running else "error",
            "provider": llm_provider,
            "url": "https://generativelanguage.googleapis.com",
            "detail": "Gemini API is reachable" if is_running else "Gemini API is unreachable or GEMINI_API_KEY is missing",
        }), 200 if is_running else 503

    return jsonify({
        "status": "ok" if is_running else "error",
        "provider": llm_provider,
        "url": ollama_service._get_base_url(),
        "detail": "Ollama is reachable" if is_running else "Connection refused",
    }), 200 if is_running else 503

@ollama_bp.get("/api/ollama/models")
@jwt_required()
def get_models():
    try:
        models = ollama_service.list_models()
        return jsonify({"status": "ok", "models": models}), 200
    except ollama_service.OllamaUnavailableError as e:
        return jsonify({"status": "error", "detail": str(e)}), 503
    except Exception as e:
        return jsonify({"status": "error", "detail": str(e)}), 500

@ollama_bp.post("/api/ollama/validate")
@jwt_required()
def validate():
    data = request.get_json()
    model_name = data.get("model")
    if not model_name:
        return jsonify({"status": "error", "detail": "model name required"}), 400

    try:
        is_valid = ollama_service.validate_model(model_name)
        return jsonify({"status": "ok", "available": is_valid}), 200
    except ollama_service.OllamaUnavailableError as e:
        return jsonify({"status": "error", "detail": str(e)}), 503