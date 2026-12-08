import importlib
import importlib.util
import json
import os
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest.mock import MagicMock, patch

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


def _ensure_optional_extensions_stubbed():
    """Allow importing app modules even if optional Flask extensions aren't installed."""
    if "flask_sqlalchemy" not in sys.modules:
        try:
            import flask_sqlalchemy  # noqa: F401
        except ImportError:
            mod = types.ModuleType("flask_sqlalchemy")

            class _Column:
                def __init__(self, *args, **kwargs):
                    pass

                def isnot(self, other):
                    return True

            class _Model:
                query = MagicMock()

                def __init__(self, **kwargs):
                    for k, v in kwargs.items():
                        setattr(self, k, v)

            class _SQLAlchemy:
                Model = _Model
                Column = _Column
                Integer = "Integer"
                String = lambda *a, **kw: "String"
                Text = "Text"
                Float = "Float"
                DateTime = "DateTime"
                Boolean = "Boolean"
                ForeignKey = lambda *a, **kw: "ForeignKey"
                relationship = lambda *a, **kw: None
                backref = lambda *a, **kw: None
                UniqueConstraint = lambda *a, **kw: None
                Index = lambda *a, **kw: None
                session = MagicMock()

                def __getattr__(self, name):
                    return lambda *a, **kw: name

                def init_app(self, app):
                    pass

            mod.SQLAlchemy = _SQLAlchemy
            sys.modules["flask_sqlalchemy"] = mod

    if "flask_migrate" not in sys.modules:
        try:
            import flask_migrate  # noqa: F401
        except ImportError:
            mod = types.ModuleType("flask_migrate")

            class _Migrate:
                def init_app(self, app, db):
                    pass

            mod.Migrate = _Migrate
            sys.modules["flask_migrate"] = mod

    if "flask_jwt_extended" not in sys.modules:
        try:
            import flask_jwt_extended  # noqa: F401
        except ImportError:
            mod = types.ModuleType("flask_jwt_extended")

            class _JWTManager:
                def init_app(self, app):
                    pass

            mod.JWTManager = _JWTManager
            mod.jwt_required = lambda *a, **kw: (lambda fn: fn)
            mod.get_jwt_identity = lambda: "1"
            mod.get_jwt = lambda: {"jti": "test-jti"}
            mod.verify_jwt_in_request = lambda *a, **kw: None
            mod.create_access_token = lambda *a, **kw: "test-token"
            sys.modules["flask_jwt_extended"] = mod

    if "flask_limiter" not in sys.modules:
        try:
            import flask_limiter  # noqa: F401
        except ImportError:
            mod = types.ModuleType("flask_limiter")
            util_mod = types.ModuleType("flask_limiter.util")

            class _Limiter:
                def __init__(self, *a, **kw):
                    pass

                def init_app(self, app):
                    pass

                def limit(self, *a, **kw):
                    return lambda fn: fn

            mod.Limiter = _Limiter
            util_mod.get_remote_address = lambda: "127.0.0.1"
            sys.modules["flask_limiter"] = mod
            sys.modules["flask_limiter.util"] = util_mod

    if "pgvector" not in sys.modules:
        try:
            import pgvector.sqlalchemy  # noqa: F401
        except ImportError:
            pgv = types.ModuleType("pgvector")
            pgv_sa = types.ModuleType("pgvector.sqlalchemy")
            pgv_sa.Vector = lambda dim: f"Vector({dim})"
            pgv.sqlalchemy = pgv_sa
            sys.modules["pgvector"] = pgv
            sys.modules["pgvector.sqlalchemy"] = pgv_sa

    if "passlib" not in sys.modules:
        try:
            import passlib.hash  # noqa: F401
        except ImportError:
            pl = types.ModuleType("passlib")
            pl_hash = types.ModuleType("passlib.hash")

            class _Hash:
                @staticmethod
                def hash(pw):
                    return f"hashed:{pw}"

                @staticmethod
                def verify(pw, h):
                    return h == f"hashed:{pw}"

            pl_hash.pbkdf2_sha256 = _Hash
            pl.hash = pl_hash
            sys.modules["passlib"] = pl
            sys.modules["passlib.hash"] = pl_hash

    for mod_name in ("pymupdf", "docx", "boto3"):
        if mod_name not in sys.modules:
            try:
                importlib.import_module(mod_name)
            except ImportError:
                sys.modules[mod_name] = types.ModuleType(mod_name)


_ensure_optional_extensions_stubbed()

from flask import Flask  # noqa: E402
from requests.exceptions import ConnectionError as ReqConnectionError  # noqa: E402
from app.services import gemini_service, ollama_service, embedding_service, retrieval_service, rag_service, ai_tools_service  # noqa: E402
from app.routes.health import health_bp  # noqa: E402
from app.routes.ollama import ollama_bp  # noqa: E402
from app.routes.dashboard import dashboard_bp  # noqa: E402
from app.routes.settings import settings_bp  # noqa: E402
from app.routes.auth import auth_bp  # noqa: E402
from app.routes.tools import tools_bp  # noqa: E402


class HybridProviderTests(unittest.TestCase):
    def setUp(self):
        ollama_service._validated_models.clear()

    # 1. Legacy AI_PROVIDER fallback
    def test_legacy_ai_provider_fallback(self):
        with patch.dict(os.environ, {"AI_PROVIDER": "gemini"}, clear=True):
            self.assertEqual(ollama_service.get_active_llm_provider(), "gemini")
            self.assertEqual(ollama_service.get_active_embedding_provider(), "gemini")
            self.assertEqual(ollama_service.get_active_provider(), "gemini")

        with patch.dict(os.environ, {}, clear=True):
            self.assertEqual(ollama_service.get_active_llm_provider(), "ollama")
            self.assertEqual(ollama_service.get_active_embedding_provider(), "ollama")

    # 2 & 3. Local hybrid: Ollama generation + Gemini embeddings
    def test_local_hybrid_selection(self):
        env = {
            "AI_PROVIDER": "ollama",
            "LLM_PROVIDER": "ollama",
            "EMBEDDING_PROVIDER": "gemini",
            "OLLAMA_GEN_MODEL": "llama3.2:3b",
            "GEMINI_EMBED_MODEL": "gemini-embedding-001",
        }
        with patch.dict(os.environ, env, clear=True):
            self.assertEqual(ollama_service.get_active_llm_provider(), "ollama")
            self.assertEqual(ollama_service.get_active_embedding_provider(), "gemini")
            self.assertFalse(ollama_service.is_gemini_llm_provider())
            self.assertTrue(ollama_service.is_gemini_embedding_provider())
            self.assertEqual(ollama_service.get_default_generation_model(), "llama3.2:3b")
            self.assertEqual(ollama_service.get_default_embedding_model(), "gemini-embedding-001")

    # 4 & 5. Production: Gemini generation + Gemini embeddings
    def test_production_gemini_selection(self):
        env = {
            "AI_PROVIDER": "gemini",
            "LLM_PROVIDER": "gemini",
            "EMBEDDING_PROVIDER": "gemini",
            "GEMINI_GEN_MODEL": "gemini-3.5-flash-lite",
            "GEMINI_EMBED_MODEL": "gemini-embedding-001",
        }
        with patch.dict(os.environ, env, clear=True):
            self.assertEqual(ollama_service.get_active_llm_provider(), "gemini")
            self.assertEqual(ollama_service.get_active_embedding_provider(), "gemini")
            self.assertTrue(ollama_service.is_gemini_llm_provider())
            self.assertTrue(ollama_service.is_gemini_embedding_provider())
            self.assertEqual(ollama_service.get_default_generation_model(), "gemini-3.5-flash-lite")
            self.assertEqual(ollama_service.get_default_embedding_model(), "gemini-embedding-001")

    # 6. Ollama offline handling
    def test_ollama_offline_handling(self):
        env = {"LLM_PROVIDER": "ollama", "EMBEDDING_PROVIDER": "gemini"}
        with patch.dict(os.environ, env, clear=True), \
             patch.object(ollama_service._session, "get", side_effect=ReqConnectionError("refused")):
            self.assertFalse(ollama_service.check_status())
            with self.assertRaises(ollama_service.OllamaUnavailableError):
                ollama_service.list_models()

    # 7. Missing Gemini API key
    def test_missing_gemini_api_key(self):
        with patch.dict(os.environ, {"LLM_PROVIDER": "gemini", "GEMINI_API_KEY": ""}, clear=True):
            self.assertFalse(gemini_service.check_status())
            with self.assertRaises(ollama_service.OllamaUnavailableError):
                ollama_service.generate_chat([{"role": "user", "content": "hi"}])
            with self.assertRaises(ollama_service.OllamaUnavailableError):
                ollama_service.generate_embedding("hello")

    # 8. Model validation routes to correct provider
    def test_model_validation_routes_to_correct_provider(self):
        with patch.dict(os.environ, {"LLM_PROVIDER": "gemini", "GEMINI_API_KEY": "k"}, clear=True), \
             patch.object(gemini_service, "validate_model", return_value=True) as mock_gem_val, \
             patch.object(ollama_service._session, "post") as mock_oll_post:
            self.assertTrue(ollama_service.validate_model("gemini-3.5-flash-lite"))
            mock_gem_val.assert_called_once_with("gemini-3.5-flash-lite")
            mock_oll_post.assert_not_called()

        mock_resp = MagicMock(status_code=200)
        with patch.dict(os.environ, {"LLM_PROVIDER": "ollama"}, clear=True), \
             patch.object(ollama_service._session, "post", return_value=mock_resp) as mock_oll_post:
            self.assertTrue(ollama_service.validate_model("llama3.2:3b"))
            mock_oll_post.assert_called_once()

    # 9 & 10. Document/query embedding consistency & 768-dim validation
    def test_document_and_query_embedding_consistency_and_768_dim(self):
        vec_768 = [0.01] * 768
        env = {"LLM_PROVIDER": "ollama", "EMBEDDING_PROVIDER": "gemini", "GEMINI_API_KEY": "k"}

        with patch.dict(os.environ, env, clear=True), \
             patch.object(gemini_service, "generate_embeddings_batch", return_value=[vec_768]) as mock_batch, \
             patch.object(gemini_service, "generate_embedding", return_value=vec_768) as mock_single, \
             patch.object(embedding_service, "validate_model_safety", return_value=True), \
             patch.object(retrieval_service, "db") as mock_db:
            mock_db.session.execute.return_value.fetchall.return_value = []

            chunks = embedding_service.generate_and_store_embeddings([{"content": "hello", "page_number": 1}])
            self.assertEqual(len(chunks), 1)
            self.assertEqual(chunks[0].embedding_model, "gemini-embedding-001")
            mock_batch.assert_called_once_with(["hello"], model="gemini-embedding-001")

            retrieval_service.retrieve_relevant_chunks("what is this?", top_k=3)
            mock_single.assert_called_once_with("what is this?", model="gemini-embedding-001")

        # Dimension mismatch raises ValueError
        with patch.dict(os.environ, env, clear=True), \
             patch.object(gemini_service, "generate_embeddings_batch", return_value=[[0.1] * 384]), \
             patch.object(embedding_service, "validate_model_safety", return_value=True):
            with self.assertRaises(ValueError):
                embedding_service.generate_and_store_embeddings([{"content": "bad dim", "page_number": 1}])

    # 12. Streaming chat with both providers
    def test_streaming_chat_both_providers(self):
        msgs = [{"role": "user", "content": "hello"}]

        # Gemini SSE -> Ollama-style stream adapter
        sse_lines = [
            b'data: {"candidates": [{"content": {"parts": [{"text": "Hi "}]}}]}',
            b'data: {"candidates": [{"content": {"parts": [{"text": "there"}]}}], "usageMetadata": {"promptTokenCount": 5, "candidatesTokenCount": 2}}',
        ]
        mock_gem_res = MagicMock(status_code=200)
        mock_gem_res.iter_lines.return_value = iter(sse_lines)
        with patch.dict(os.environ, {"LLM_PROVIDER": "gemini", "GEMINI_API_KEY": "k"}, clear=True), \
             patch.object(gemini_service._session, "request", return_value=mock_gem_res):
            stream = ollama_service.generate_chat(msgs, stream=True)
            parsed = [json.loads(line.decode("utf-8")) for line in stream.iter_lines()]
            self.assertEqual(parsed[0]["message"]["content"], "Hi ")
            self.assertEqual(parsed[1]["message"]["content"], "there")
            self.assertTrue(parsed[-1]["done"])
            self.assertEqual(parsed[-1]["eval_count"], 2)

        # Ollama native stream
        mock_oll_res = MagicMock(status_code=200)
        with patch.dict(os.environ, {"LLM_PROVIDER": "ollama"}, clear=True), \
             patch.object(ollama_service, "validate_model", return_value=True), \
             patch.object(ollama_service._session, "post", return_value=mock_oll_res) as mock_post:
            res = ollama_service.generate_chat(msgs, model="llama3.2:3b", stream=True)
            self.assertIs(res, mock_oll_res)
            self.assertIn("/api/chat", mock_post.call_args[0][0])

    # 11, 13, 14, 15. Health, Dashboard, Settings, and No localhost:11434 in production
    def test_production_routes_no_localhost_and_api_compatibility(self):
        app = Flask(__name__)
        app.config["MAX_CONTENT_LENGTH"] = 26214400
        app.register_blueprint(health_bp, url_prefix="/api")
        app.register_blueprint(ollama_bp)
        app.register_blueprint(dashboard_bp)
        app.register_blueprint(settings_bp)
        client = app.test_client()

        prod_env = {
            "AI_PROVIDER": "gemini",
            "LLM_PROVIDER": "gemini",
            "EMBEDDING_PROVIDER": "gemini",
            "GEMINI_API_KEY": "k",
            "GEMINI_GEN_MODEL": "gemini-3.5-flash-lite",
            "GEMINI_EMBED_MODEL": "gemini-embedding-001",
        }

        def _guard_no_localhost(url, *args, **kwargs):
            if "11434" in str(url) or "localhost" in str(url):
                raise AssertionError(f"Production unexpectedly called local URL: {url}")
            raise AssertionError(f"Unexpected HTTP call in mocked test: {url}")

        gemini_models = [
            {"name": "gemini-3.5-flash-lite", "displayName": "Gemini 2.5 Flash"},
            {"name": "gemini-embedding-001", "displayName": "Gemini Embedding 001"},
        ]

        with patch.dict(os.environ, prod_env, clear=True), \
             patch("requests.get", side_effect=_guard_no_localhost), \
             patch.object(ollama_service._session, "get", side_effect=_guard_no_localhost), \
             patch.object(gemini_service, "check_status", return_value=True), \
             patch.object(gemini_service, "list_models", return_value=gemini_models), \
             patch("app.routes.health.db") as mock_hdb, \
             patch("app.routes.health.AppSettings") as mock_hsettings, \
             patch("app.routes.dashboard.db") as mock_ddb, \
             patch("app.routes.dashboard.AppSettings") as mock_dsettings, \
             patch("app.routes.dashboard.Document") as mock_ddoc, \
             patch("app.routes.dashboard.Chat") as mock_dchat, \
             patch("app.routes.dashboard.Message") as mock_dmsg, \
             patch("app.routes.dashboard.Collection") as mock_dcol, \
             patch("app.routes.settings.get_or_create_account") as mock_sacc, \
             patch("app.routes.settings.get_or_create_settings") as mock_sset, \
             patch("app.routes.settings.User") as mock_suser, \
             patch("app.routes.settings.Document") as mock_sdoc, \
             patch("app.routes.settings.db") as mock_sdb:

            mock_hdb.session.execute.return_value.fetchone.return_value = (1,)
            mock_hsettings.query.first.return_value = MagicMock(generation_model="llama3.2:3b")

            mock_ddb.session.execute.return_value.fetchone.return_value = ("0.8.0",)
            mock_ddb.session.query.return_value.join.return_value.filter.return_value.scalar.return_value = 0
            mock_dsettings.query.filter_by.return_value.first.return_value = MagicMock(
                generation_model="llama3.2:3b", embedding_model="nomic-embed-text"
            )
            mock_ddoc.query.filter_by.return_value.order_by.return_value.all.return_value = []
            mock_dchat.query.filter_by.return_value.count.return_value = 0
            mock_dchat.query.filter_by.return_value.order_by.return_value.limit.return_value.all.return_value = []
            mock_dmsg.query.join.return_value.filter.return_value.order_by.return_value.limit.return_value.all.return_value = []
            mock_dcol.query.filter_by.return_value.order_by.return_value.limit.return_value.all.return_value = []

            mock_suser.query.get.return_value = None
            mock_sacc.return_value = MagicMock(username="u", email="u@e.com", password_hash="x", created_at=None)
            mock_sset.return_value = MagicMock(
                theme="system", ollama_url="http://localhost:11434",
                generation_model="llama3.2:3b", embedding_model="nomic-embed-text",
                chunk_size=600, chunk_overlap=100, retrieval_top_k=3,
                similarity_threshold=0.45, context_num_ctx=2048, max_output_tokens=512, temperature=0.3,
            )
            mock_sdoc.query.filter_by.return_value.count.return_value = 0
            mock_sdb.session.query.return_value.filter.return_value.scalar.return_value = 0
            mock_sdb.session.query.return_value.join.return_value.filter.return_value.scalar.return_value = 0

            # /api/health/system
            r_health = client.get("/api/health/system")
            self.assertEqual(r_health.status_code, 200)
            d_health = r_health.get_json()
            self.assertEqual(d_health["ai_provider"], "gemini")
            self.assertEqual(d_health["llm_provider"], "gemini")
            self.assertEqual(d_health["embedding_provider"], "gemini")
            self.assertEqual(d_health["ollama"], "ok")
            self.assertEqual(d_health["selected_model"], "gemini-3.5-flash-lite")

            # /api/dashboard/summary
            r_dash = client.get("/api/dashboard/summary")
            self.assertEqual(r_dash.status_code, 200)
            sh = r_dash.get_json()["system_health"]
            self.assertEqual(sh["llm_provider"], "gemini")
            self.assertEqual(sh["embedding_provider"], "gemini")
            self.assertEqual(sh["ollama"], "ok")
            self.assertEqual(sh["selected_llm"], "gemini-3.5-flash-lite")
            self.assertTrue(sh["selected_llm_available"])
            self.assertEqual(sh["embedding_model"], "gemini-embedding-001")
            self.assertTrue(sh["embedding_model_available"])

            # POST /api/settings/ollama/test
            r_test = client.post("/api/settings/ollama/test", json={"ollama_url": "http://localhost:11434"})
            self.assertEqual(r_test.status_code, 200)
            d_test = r_test.get_json()
            self.assertEqual(d_test["status"], "ok")
            self.assertEqual(d_test["provider"], "gemini")
            self.assertNotIn("11434", d_test["url"])

            # GET /api/settings
            r_set = client.get("/api/settings")
            self.assertEqual(r_set.status_code, 200)
            d_set = r_set.get_json()
            self.assertEqual(d_set["providers"]["llm_provider"], "gemini")
            self.assertEqual(d_set["providers"]["embedding_provider"], "gemini")
            self.assertEqual(d_set["ollama"]["generation_model"], "gemini-3.5-flash-lite")
            self.assertEqual(d_set["ollama"]["embedding_model"], "gemini-embedding-001")

            # GET /api/ollama/status
            r_oll = client.get("/api/ollama/status")
            self.assertEqual(r_oll.status_code, 200)
            d_oll = r_oll.get_json()
            self.assertEqual(d_oll["status"], "ok")
            self.assertEqual(d_oll["provider"], "gemini")
            self.assertNotIn("11434", d_oll["url"])

    def test_env_loading_precedence_backend_over_root_and_os_wins(self):
        with tempfile.TemporaryDirectory() as tmpdir:
            root_dir = Path(tmpdir)
            backend_dir = root_dir / "backend"
            app_dir = backend_dir / "app"
            app_dir.mkdir(parents=True)

            (root_dir / ".env").write_text(
                "LLM_PROVIDER=gemini\nEMBEDDING_PROVIDER=ollama\nOLLAMA_GEN_MODEL=root-model\n",
                encoding="utf-8",
            )
            (backend_dir / ".env").write_text(
                "LLM_PROVIDER=ollama\nEMBEDDING_PROVIDER=gemini\nGEMINI_EMBED_MODEL=gemini-embedding-001\nEMBEDDING_DIM=768\n",
                encoding="utf-8",
            )

            cfg_src = (BACKEND_DIR / "app" / "config.py").read_text(encoding="utf-8")
            fake_cfg_path = app_dir / "config.py"
            fake_cfg_path.write_text(cfg_src, encoding="utf-8")

            with patch.dict(os.environ, {"OLLAMA_GEN_MODEL": "os-override-model"}, clear=True):
                spec = importlib.util.spec_from_file_location("temp_cfg", str(fake_cfg_path))
                temp_cfg = importlib.util.module_from_spec(spec)
                spec.loader.exec_module(temp_cfg)

                self.assertEqual(temp_cfg.Config.LLM_PROVIDER, "ollama")
                self.assertEqual(temp_cfg.Config.EMBEDDING_PROVIDER, "gemini")
                self.assertEqual(temp_cfg.Config.OLLAMA_GEN_MODEL, "os-override-model")
                self.assertEqual(temp_cfg.Config.GEMINI_EMBED_MODEL, "gemini-embedding-001")
                self.assertEqual(temp_cfg.Config.EMBEDDING_DIM, 768)

    def test_local_register_login_and_dashboard_with_hybrid_health(self):
        from passlib.hash import pbkdf2_sha256

        app = Flask(__name__)
        app.register_blueprint(auth_bp)
        app.register_blueprint(health_bp, url_prefix="/api")
        app.register_blueprint(dashboard_bp)
        client = app.test_client()

        stored_users = {}

        class _FakeUser:
            def __init__(self, full_name, email, password_hash):
                self.id = 1
                self.full_name = full_name
                self.email = email
                self.password_hash = password_hash

        def _filter_by(**kwargs):
            m = MagicMock()
            m.first.return_value = stored_users.get(kwargs.get("email"))
            return m

        def _add_user(obj):
            if hasattr(obj, "email"):
                stored_users[obj.email] = obj

        local_env = {
            "APP_ENV": "development",
            "AI_PROVIDER": "ollama",
            "LLM_PROVIDER": "ollama",
            "EMBEDDING_PROVIDER": "gemini",
            "OLLAMA_GEN_MODEL": "llama3.2:3b",
            "GEMINI_EMBED_MODEL": "gemini-embedding-001",
            "GEMINI_API_KEY": "test-key",
            "EMBEDDING_DIM": "768",
        }

        with patch.dict(os.environ, local_env, clear=True), \
             patch("app.routes.auth.User") as mock_user_cls, \
             patch("app.routes.auth.db") as mock_auth_db, \
             patch("app.routes.auth.create_access_token", return_value="jwt-local-token"), \
             patch.object(ollama_service, "_check_ollama_status", return_value=True), \
             patch.object(ollama_service, "list_models", return_value=[{"name": "llama3.2:3b"}]), \
             patch.object(gemini_service, "check_status", return_value=True), \
             patch.object(gemini_service, "validate_model", return_value=True), \
             patch("app.routes.health.db") as mock_hdb, \
             patch("app.routes.health.AppSettings") as mock_hset, \
             patch("app.routes.dashboard.db") as mock_ddb, \
             patch("app.routes.dashboard.AppSettings") as mock_dset, \
             patch("app.routes.dashboard.Document") as mock_ddoc, \
             patch("app.routes.dashboard.Chat") as mock_dchat, \
             patch("app.routes.dashboard.Message") as mock_dmsg, \
             patch("app.routes.dashboard.Collection") as mock_dcol:

            mock_user_cls.side_effect = _FakeUser
            mock_user_cls.query.filter_by.side_effect = _filter_by
            mock_auth_db.session.add.side_effect = _add_user

            # 1. Register
            r_reg = client.post("/api/auth/register", json={
                "full_name": "Local Tester",
                "email": "tester@example.com",
                "password": "secret-password",
                "confirm_password": "secret-password",
            })
            self.assertEqual(r_reg.status_code, 201)
            self.assertEqual(r_reg.get_json()["access_token"], "jwt-local-token")
            self.assertTrue(pbkdf2_sha256.verify("secret-password", stored_users["tester@example.com"].password_hash))

            # 2. Login
            r_login = client.post("/api/auth/login", json={
                "email": "tester@example.com",
                "password": "secret-password",
            })
            self.assertEqual(r_login.status_code, 200)
            token = r_login.get_json()["access_token"]

            # 3. Dashboard summary + Health
            mock_hdb.session.execute.return_value.fetchone.return_value = (1,)
            mock_hset.query.first.return_value = MagicMock(generation_model="llama3.2:3b")
            mock_ddb.session.execute.return_value.fetchone.return_value = ("0.8.0",)
            mock_ddb.session.query.return_value.join.return_value.filter.return_value.scalar.return_value = 0
            mock_dset.query.filter_by.return_value.first.return_value = MagicMock(
                generation_model="llama3.2:3b", embedding_model="nomic-embed-text"
            )
            mock_ddoc.query.filter_by.return_value.order_by.return_value.all.return_value = []
            mock_dchat.query.filter_by.return_value.count.return_value = 0
            mock_dchat.query.filter_by.return_value.order_by.return_value.limit.return_value.all.return_value = []
            mock_dmsg.query.join.return_value.filter.return_value.order_by.return_value.limit.return_value.all.return_value = []
            mock_dcol.query.filter_by.return_value.order_by.return_value.limit.return_value.all.return_value = []

            r_dash = client.get("/api/dashboard/summary", headers={"Authorization": f"Bearer {token}"})
            self.assertEqual(r_dash.status_code, 200)
            sh = r_dash.get_json()["system_health"]
            self.assertEqual(sh["llm_provider"], "ollama")
            self.assertEqual(sh["embedding_provider"], "gemini")
            self.assertEqual(sh["selected_llm"], "llama3.2:3b")
            self.assertEqual(sh["embedding_model"], "gemini-embedding-001")
            self.assertTrue(sh["selected_llm_available"])
            self.assertTrue(sh["embedding_model_available"])

            r_health = client.get("/api/health/system")
            self.assertEqual(r_health.status_code, 200)
            dh = r_health.get_json()
            self.assertEqual(dh["llm_provider"], "ollama")
            self.assertEqual(dh["embedding_provider"], "gemini")
            self.assertEqual(dh["llm_status"], "ok")
            self.assertEqual(dh["embedding_status"], "ok")


class AIToolsHybridTests(unittest.TestCase):
    def _make_tools_app(self):
        app = Flask(__name__)
        app.register_blueprint(tools_bp)
        return app.test_client()

    def _fake_chunks(self, doc_id=1):
        return [
            {"id": 10 + doc_id, "page_number": 1, "content": "Intelligent agents perceive their environment through sensors and act through actuators."},
            {"id": 20 + doc_id, "page_number": 2, "content": "Rational agents select actions that maximize expected performance measure given percept sequences."},
        ]

    # A. Provider selection for AI Tools
    def test_tools_model_selection(self):
        with patch.dict(os.environ, {"LLM_PROVIDER": "gemini", "EMBEDDING_PROVIDER": "gemini"}, clear=True):
            self.assertEqual(ai_tools_service._tools_model(), "gemini-3.5-flash-lite")
            self.assertEqual(ollama_service.get_active_embedding_provider(), "gemini")

        with patch.dict(os.environ, {"LLM_PROVIDER": "ollama", "EMBEDDING_PROVIDER": "gemini"}, clear=True):
            self.assertEqual(ai_tools_service._tools_model(), "llama3.2:3b")
            self.assertEqual(ollama_service.get_active_embedding_provider(), "gemini")

        with patch.dict(os.environ, {"LLM_PROVIDER": "ollama", "OLLAMA_GEN_MODEL": "qwen2.5:3b"}, clear=True):
            self.assertEqual(ai_tools_service._tools_model(), "qwen2.5:3b")

        with patch.dict(os.environ, {"LLM_PROVIDER": "ollama", "OLLAMA_GEN_MODEL": "qwen2.5:3b", "OLLAMA_TOOLS_MODEL": "llama3.2:latest"}, clear=True):
            self.assertEqual(ai_tools_service._tools_model(), "llama3.2:latest")

    # B. Document Summarizer (complete, pages, section, ownership)
    def test_summarizer_scopes_provider_and_ownership(self):
        client = self._make_tools_app()
        fake_doc = MagicMock(id=7, original_filename="Module 3.pdf", status="Indexed")
        fake_chunks = self._fake_chunks(7)

        for scope, extra in [("complete", {}), ("pages", {"page_start": 1, "page_end": 2}), ("section", {"section_query": "rational agents"})]:
            with patch.dict(os.environ, {"LLM_PROVIDER": "gemini", "GEMINI_API_KEY": "k"}, clear=True), \
                 patch("app.routes.tools._owner", return_value="user_1"), \
                 patch.object(ai_tools_service, "get_scoped_chunks", return_value=(fake_doc, fake_chunks)) as mock_scope, \
                 patch.object(ai_tools_service, "generate_chat", return_value={"message": {"content": "Grounded summary (Page 1)."}}) as mock_chat:
                res = client.post("/api/tools/summarize", json={"document_id": 7, "scope": scope, "style": "detailed", **extra})
                self.assertEqual(res.status_code, 200)
                body = res.get_json()
                self.assertEqual(body["document_name"], "Module 3.pdf")
                self.assertEqual(body["scope"], scope)
                self.assertIn("Grounded summary", body["summary"])
                self.assertTrue(len(body["citations"]) > 0)
                mock_scope.assert_called_once()
                self.assertEqual(mock_scope.call_args.kwargs["owner_id"], "user_1")
                self.assertEqual(mock_chat.call_args.kwargs["model"], "gemini-3.5-flash-lite")

        # Ownership enforcement: Document not found -> 400
        with patch("app.routes.tools._owner", return_value="user_2"), \
             patch("app.services.ai_tools_service.Document") as mock_doc_cls:
            mock_doc_cls.query.filter_by.return_value.first.return_value = None
            res_unauth = client.post("/api/tools/summarize", json={"document_id": 7})
            self.assertEqual(res_unauth.status_code, 400)
            mock_doc_cls.query.filter_by.assert_called_once_with(id=7, owner_id="user_2")

    # C. Quiz Generator
    def test_quiz_generator_json_schema_and_ownership(self):
        client = self._make_tools_app()
        fake_doc = MagicMock(id=7, original_filename="Module 3.pdf", status="Indexed")
        quiz_json = json.dumps({
            "questions": [{
                "question": "What does a rational agent maximize?",
                "options": ["Expected performance", "Random noise", "Latency", "Memory"],
                "correct_index": 0,
                "explanation": "Defined on Page 2.",
                "page_number": 2,
            }]
        })

        with patch.dict(os.environ, {"LLM_PROVIDER": "gemini", "GEMINI_API_KEY": "k"}, clear=True), \
             patch("app.routes.tools._owner", return_value="user_1"), \
             patch.object(ai_tools_service, "get_scoped_chunks", return_value=(fake_doc, self._fake_chunks(7))) as mock_scope, \
             patch.object(ai_tools_service, "generate_chat", return_value={"message": {"content": quiz_json}}) as mock_chat:
            res = client.post("/api/tools/quiz", json={"document_id": 7, "difficulty": "medium", "num_questions": 1})
            self.assertEqual(res.status_code, 200)
            body = res.get_json()
            self.assertEqual(len(body["questions"]), 1)
            q = body["questions"][0]
            self.assertEqual(len(q["options"]), 4)
            self.assertEqual(q["correct_index"], 0)
            self.assertIn("Page 2", q["explanation"])
            self.assertTrue(len(body["citations"]) > 0)
            self.assertEqual(mock_scope.call_args.kwargs["owner_id"], "user_1")
            self.assertEqual(mock_chat.call_args.kwargs["response_format"], "json")
            self.assertEqual(mock_chat.call_args.kwargs["model"], "gemini-3.5-flash-lite")

    # D. Flashcards
    def test_flashcards_json_schema_citations_and_ownership(self):
        client = self._make_tools_app()
        fake_doc = MagicMock(id=7, original_filename="Module 3.pdf", status="Indexed")
        cards_json = json.dumps({
            "flashcards": [{
                "question": "What are sensors and actuators?",
                "answer": "Interfaces through which an agent perceives and acts.",
                "page_number": 1,
            }]
        })

        with patch.dict(os.environ, {"LLM_PROVIDER": "gemini", "GEMINI_API_KEY": "k"}, clear=True), \
             patch("app.routes.tools._owner", return_value="user_1"), \
             patch.object(ai_tools_service, "get_scoped_chunks", return_value=(fake_doc, self._fake_chunks(7))) as mock_scope, \
             patch.object(ai_tools_service, "generate_chat", return_value={"message": {"content": cards_json}}) as mock_chat:
            res = client.post("/api/tools/flashcards", json={"document_id": 7, "num_cards": 1})
            self.assertEqual(res.status_code, 200)
            body = res.get_json()
            self.assertEqual(len(body["flashcards"]), 1)
            self.assertEqual(body["flashcards"][0]["source_document"], "Module 3.pdf")
            self.assertTrue(len(body["citations"]) > 0)
            self.assertEqual(mock_scope.call_args.kwargs["owner_id"], "user_1")
            self.assertEqual(mock_chat.call_args.kwargs["response_format"], "json")
            self.assertEqual(mock_chat.call_args.kwargs["model"], "gemini-3.5-flash-lite")

    # E. Study Mode (explain, ask_me, revision_notes)
    def test_study_mode_actions_and_provider_selection(self):
        client = self._make_tools_app()
        fake_doc = MagicMock(id=7, original_filename="Module 3.pdf", status="Indexed")

        for action in ("explain", "ask_me", "revision_notes"):
            with patch.dict(os.environ, {"LLM_PROVIDER": "gemini", "GEMINI_API_KEY": "k"}, clear=True), \
                 patch("app.routes.tools._owner", return_value="user_1"), \
                 patch.object(ai_tools_service, "get_scoped_chunks", return_value=(fake_doc, self._fake_chunks(7))), \
                 patch.object(ai_tools_service, "generate_chat", return_value={"message": {"content": f"Study {action} content (Page 1)"}}) as mock_chat:
                res = client.post("/api/tools/study", json={"document_id": 7, "action": action, "topic": "agents"})
                self.assertEqual(res.status_code, 200)
                body = res.get_json()
                self.assertEqual(body["action"], action)
                self.assertEqual(body["document_name"], "Module 3.pdf")
                self.assertIn(action, body["content"])
                self.assertTrue(len(body["citations"]) > 0)
                self.assertEqual(mock_chat.call_args.kwargs["model"], "gemini-3.5-flash-lite")

    # F. Compare Docs
    def test_compare_docs_independent_retrieval_ownership_and_same_id_rejection(self):
        client = self._make_tools_app()
        doc1 = MagicMock(id=7, original_filename="Module 3.pdf", status="Indexed")
        doc2 = MagicMock(id=8, original_filename="Module 4.pdf", status="Indexed")

        with patch("app.routes.tools._owner", return_value="user_1"):
            res_same = client.post("/api/tools/compare", json={"document_id_1": 7, "document_id_2": 7})
            self.assertEqual(res_same.status_code, 400)

        with patch.dict(os.environ, {"LLM_PROVIDER": "gemini", "GEMINI_API_KEY": "k"}, clear=True), \
             patch("app.routes.tools._owner", return_value="user_1"), \
             patch.object(ai_tools_service, "get_scoped_chunks", side_effect=[(doc1, self._fake_chunks(7)), (doc2, self._fake_chunks(8))]) as mock_scope, \
             patch.object(ai_tools_service, "generate_chat", return_value={"message": {"content": "## Similarities\nBoth cover agents."}}) as mock_chat:
            res = client.post("/api/tools/compare", json={"document_id_1": 7, "document_id_2": 8})
            self.assertEqual(res.status_code, 200)
            body = res.get_json()
            self.assertEqual(body["doc_1"]["name"], "Module 3.pdf")
            self.assertEqual(body["doc_2"]["name"], "Module 4.pdf")
            self.assertIn("Similarities", body["comparison"])
            self.assertEqual(len(body["citations"]), 4)
            self.assertEqual(mock_scope.call_count, 2)
            self.assertEqual(mock_scope.call_args_list[0].kwargs["owner_id"], "user_1")
            self.assertEqual(mock_scope.call_args_list[1].kwargs["owner_id"], "user_1")
            self.assertEqual(mock_chat.call_args.kwargs["model"], "gemini-3.5-flash-lite")


class TimeoutAndRetryTests(unittest.TestCase):
    def test_gemini_success_and_no_retry_on_401_or_404(self):
        ok_resp = MagicMock(status_code=200)
        ok_resp.json.return_value = {"candidates": [{"content": {"parts": [{"text": "Summary ok"}]}}]}
        with patch.dict(os.environ, {"GEMINI_API_KEY": "k"}, clear=True), \
             patch.object(gemini_service._session, "request", return_value=ok_resp) as mock_req:
            out = gemini_service.generate_chat([{"role": "user", "content": "hi"}])
            self.assertEqual(out["message"]["content"], "Summary ok")
            self.assertEqual(mock_req.call_count, 1)

        # Non-retryable 401 should fail immediately without retry as GeminiAuthError
        unauth_resp = MagicMock(status_code=401)
        unauth_resp.json.return_value = {"error": {"status": "UNAUTHENTICATED", "message": "Invalid key"}}
        with patch.dict(os.environ, {"GEMINI_API_KEY": "k"}, clear=True), \
             patch.object(gemini_service._session, "request", return_value=unauth_resp) as mock_req, \
             patch("app.services.gemini_service.time.sleep") as mock_sleep:
            with self.assertRaises(gemini_service.GeminiAuthError):
                gemini_service.generate_chat([{"role": "user", "content": "hi"}])
            self.assertEqual(mock_req.call_count, 1)
            mock_sleep.assert_not_called()

    def test_gemini_transient_503_retries_then_succeeds(self):
        r503 = MagicMock(status_code=503)
        r200 = MagicMock(status_code=200)
        r200.json.return_value = {"candidates": [{"content": {"parts": [{"text": "Recovered"}]}}]}
        with patch.dict(os.environ, {"GEMINI_API_KEY": "k"}, clear=True), \
             patch.object(gemini_service, "GEMINI_MAX_RETRIES", 2), \
             patch.object(gemini_service._session, "request", side_effect=[r503, r200]) as mock_req, \
             patch("app.services.gemini_service.time.sleep") as mock_sleep:
            out = gemini_service.generate_chat([{"role": "user", "content": "hi"}])
            self.assertEqual(out["message"]["content"], "Recovered")
            self.assertEqual(mock_req.call_count, 2)
            mock_sleep.assert_called_once()

    def test_gemini_timeout_raises_504_without_duplicate_retry(self):
        from requests.exceptions import ReadTimeout

        app = Flask(__name__)
        app.register_blueprint(tools_bp)
        client = app.test_client()
        fake_doc = MagicMock(id=7, original_filename="Module 3.pdf", status="Indexed")
        fake_chunks = [{"id": 1, "page_number": 1, "content": "Agent theory content."}]

        with patch.dict(os.environ, {"LLM_PROVIDER": "gemini", "GEMINI_API_KEY": "k"}, clear=True), \
             patch("app.routes.tools._owner", return_value="user_1"), \
             patch.object(ai_tools_service, "get_scoped_chunks", return_value=(fake_doc, fake_chunks)), \
             patch.object(gemini_service._session, "request", side_effect=ReadTimeout("read timed out")) as mock_req:
            res = client.post("/api/tools/summarize", json={"document_id": 7, "scope": "complete"})
            self.assertEqual(res.status_code, 504)
            self.assertIn("timed out", res.get_json()["error"].lower())
            # Must not retry ReadTimeout to avoid duplicate Gemini generation requests
            self.assertEqual(mock_req.call_count, 1)

    def test_ollama_timeout_raises_ollama_timeout_error(self):
        from requests.exceptions import ReadTimeout

        with patch.dict(os.environ, {"LLM_PROVIDER": "ollama"}, clear=True), \
             patch.object(ollama_service, "validate_model", return_value=True), \
             patch.object(ollama_service._session, "post", side_effect=ReadTimeout("timed out")):
            with self.assertRaises(ollama_service.OllamaTimeoutError):
                ollama_service.generate_chat([{"role": "user", "content": "hi"}], model="llama3.2:3b")

    def test_gemini_error_classifications_in_tools_route(self):
        app = Flask(__name__)
        app.register_blueprint(tools_bp)
        client = app.test_client()
        fake_doc = MagicMock(id=7, original_filename="Module 3.pdf", status="Indexed")
        fake_chunks = [{"id": 1, "page_number": 1, "content": "Agent theory content."}]

        cases = [
            (400, {"error": {"status": "INVALID_ARGUMENT", "message": "Token limit exceeded"}}, 400, "token limit"),
            (403, {"error": {"status": "PERMISSION_DENIED", "message": "API key forbidden"}}, 502, "authentication"),
            (429, {"error": {"status": "RESOURCE_EXHAUSTED", "message": "Quota exceeded"}}, 429, "rate limit"),
            (503, {"error": {"status": "UNAVAILABLE", "message": "This model is currently experiencing high demand."}}, 503, "high demand"),
        ]
        for upstream_code, body, expected_http, expected_substr in cases:
            resp = MagicMock(status_code=upstream_code, ok=False)
            resp.json.return_value = body
            with patch.dict(os.environ, {"LLM_PROVIDER": "gemini", "GEMINI_API_KEY": "k"}, clear=True), \
                 patch.object(gemini_service, "GEMINI_MAX_RETRIES", 0), \
                 patch("app.routes.tools._owner", return_value="user_1"), \
                 patch.object(ai_tools_service, "get_scoped_chunks", return_value=(fake_doc, fake_chunks)), \
                 patch.object(gemini_service._session, "request", return_value=resp):
                r = client.post("/api/tools/summarize", json={"document_id": 7, "scope": "complete"})
                self.assertEqual(r.status_code, expected_http)
                self.assertIn(expected_substr, r.get_json()["error"].lower())

    def test_all_five_tools_share_gemini_pipeline_and_retry(self):
        app = Flask(__name__)
        app.register_blueprint(tools_bp)
        client = app.test_client()
        doc1 = MagicMock(id=7, original_filename="Module 3.pdf", status="Indexed")
        doc2 = MagicMock(id=8, original_filename="Module 4.pdf", status="Indexed")
        chunks = [{"id": 1, "page_number": 1, "content": "Agent theory content."}]

        endpoints = [
            ("/api/tools/summarize", {"document_id": 7, "scope": "complete"}),
            ("/api/tools/quiz", {"document_id": 7, "num_questions": 1}),
            ("/api/tools/flashcards", {"document_id": 7, "num_cards": 1}),
            ("/api/tools/study", {"document_id": 7, "action": "explain"}),
            ("/api/tools/compare", {"document_id_1": 7, "document_id_2": 8}),
        ]
        for path, payload in endpoints:
            r503 = MagicMock(status_code=503, ok=False)
            r503.json.return_value = {"error": {"status": "UNAVAILABLE", "message": "This model is currently experiencing high demand."}}
            side_effects = [(doc1, chunks), (doc2, chunks)] if path.endswith("/compare") else [(doc1, chunks)]

            with patch.dict(os.environ, {"LLM_PROVIDER": "gemini", "GEMINI_API_KEY": "k"}, clear=True), \
                 patch.object(gemini_service, "GEMINI_MAX_RETRIES", 1), \
                 patch("app.routes.tools._owner", return_value="user_1"), \
                 patch.object(ai_tools_service, "get_scoped_chunks", side_effect=side_effects), \
                 patch.object(gemini_service._session, "request", return_value=r503) as mock_req, \
                 patch("app.services.gemini_service.time.sleep") as mock_sleep:
                res = client.post(path, json=payload)
                self.assertEqual(res.status_code, 503, f"Expected 503 on {path}")
                self.assertIn("high demand", res.get_json()["error"].lower())
                self.assertEqual(mock_req.call_count, 2)
                self.assertIn("gemini-3.5-flash-lite:generateContent", mock_req.call_args[0][1])
                self.assertEqual(mock_req.call_args.kwargs["timeout"], (10, 120))
                mock_sleep.assert_called_once()


if __name__ == "__main__":
    unittest.main()
