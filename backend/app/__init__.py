from flask import Flask, jsonify
from flask_cors import CORS
from .config import Config
from .extensions import db, migrate, limiter
from .routes.health import health_bp
from .routes.ollama import ollama_bp
from .routes.documents import documents_bp
from .routes.chat import chat_bp
from .routes.collections import collections_bp
from .routes.search import search_bp
from .routes.tools import tools_bp
from .routes.settings import settings_bp
from .routes.dashboard import dashboard_bp
from .models import collection as _collection_models  # noqa: F401
from .models import settings as _settings_models  # noqa: F401

def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    CORS(app, resources={r"/api/*": {"origins": app.config["FRONTEND_ORIGIN"]}})

    db.init_app(app)
    migrate.init_app(app, db)
    limiter.init_app(app)

    @app.after_request
    def add_security_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "SAMEORIGIN")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        return response

    app.register_blueprint(health_bp, url_prefix="/api")
    app.register_blueprint(ollama_bp)
    app.register_blueprint(documents_bp)
    app.register_blueprint(chat_bp)
    app.register_blueprint(collections_bp)
    app.register_blueprint(search_bp)
    app.register_blueprint(tools_bp)
    app.register_blueprint(settings_bp)
    app.register_blueprint(dashboard_bp)

    @app.errorhandler(404)
    def not_found(_):
        return jsonify({"error": {"code": "not_found", "message": "Not found"}}), 404

    @app.errorhandler(500)
    def internal(_):
        return jsonify({"error": {"code": "internal_error", "message": "Internal server error"}}), 500

    return app