import logging
from pathlib import Path
from flask import Flask, jsonify
from flask_cors import CORS
from werkzeug.middleware.proxy_fix import ProxyFix
from .config import Config, BACKEND_DIR
from .extensions import db, migrate, limiter, jwt
from .routes.health import health_bp
from .routes.ollama import ollama_bp
from .routes.documents import documents_bp
from .routes.chat import chat_bp
from .routes.collections import collections_bp
from .routes.search import search_bp
from .routes.tools import tools_bp
from .routes.settings import settings_bp
from .routes.dashboard import dashboard_bp
from .routes.auth import auth_bp
from .models import collection as _collection_models  # noqa: F401
from .models import settings as _settings_models  # noqa: F401
from .models import user as _user_models  # noqa: F401

def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)

    if app.config.get("IS_PRODUCTION"):
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)
        if app.config.get("STORAGE_BACKEND") == "local":
            upload_path = Path(app.config.get("UPLOAD_FOLDER", "")).resolve()
            if upload_path == BACKEND_DIR.resolve() or BACKEND_DIR.resolve() in upload_path.parents:
                logging.getLogger(__name__).warning(
                    "STORAGE_BACKEND=local with ephemeral UPLOAD_FOLDER (%s) will lose files on redeploy. "
                    "Set STORAGE_BACKEND=s3 for Render Free.",
                    upload_path,
                )

    CORS(
        app,
        resources={
            r"/api/*": {
                "origins": app.config["FRONTEND_ORIGINS"],
                "allow_headers": ["Content-Type", "Authorization"],
                "methods": ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
            }
        },
    )

    db.init_app(app)
    migrate.init_app(app, db)
    limiter.init_app(app)
    jwt.init_app(app)

    @jwt.token_in_blocklist_loader
    def check_if_token_revoked(_jwt_header, jwt_payload):
        jti = jwt_payload["jti"]
        return _user_models.RevokedToken.query.filter_by(jti=jti).first() is not None

    @jwt.expired_token_loader
    def expired_token(_jwt_header, _jwt_payload):
        return jsonify({"error": "Session expired. Please log in again."}), 401

    @jwt.invalid_token_loader
    def invalid_token(_err):
        return jsonify({"error": "Invalid authentication token."}), 401

    @jwt.unauthorized_loader
    def missing_token(_err):
        return jsonify({"error": "Authentication required."}), 401

    @jwt.revoked_token_loader
    def revoked_token(_jwt_header, _jwt_payload):
        return jsonify({"error": "Session has been logged out."}), 401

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
    app.register_blueprint(auth_bp)

    @app.errorhandler(413)
    def payload_too_large(_):
        return jsonify({"error": "Uploaded file exceeds maximum allowed size."}), 413

    @app.errorhandler(404)
    def not_found(_):
        return jsonify({"error": {"code": "not_found", "message": "Not found"}}), 404

    @app.errorhandler(500)
    def internal(_):
        return jsonify({"error": {"code": "internal_error", "message": "Internal server error"}}), 500

    return app