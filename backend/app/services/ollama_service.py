import os
import logging
import requests
from requests.exceptions import ConnectionError, Timeout, RequestException, HTTPError
from . import gemini_service

logger = logging.getLogger(__name__)


def get_active_llm_provider() -> str:
    fallback = os.getenv("AI_PROVIDER") or "ollama"
    return (os.getenv("LLM_PROVIDER") or fallback).strip().lower()


def get_active_embedding_provider() -> str:
    fallback = os.getenv("AI_PROVIDER") or "ollama"
    return (os.getenv("EMBEDDING_PROVIDER") or fallback).strip().lower()


def get_active_provider() -> str:
    return get_active_llm_provider()


def is_gemini_llm_provider() -> bool:
    return get_active_llm_provider() == "gemini"


def is_gemini_embedding_provider() -> bool:
    return get_active_embedding_provider() == "gemini"


def is_gemini_provider() -> bool:
    return is_gemini_llm_provider()


def get_default_generation_model() -> str:
    if is_gemini_llm_provider():
        return os.getenv("GEMINI_GEN_MODEL", gemini_service.DEFAULT_GEMINI_GEN_MODEL)
    return os.getenv("OLLAMA_GEN_MODEL") or os.getenv("OLLAMA_MODEL") or "llama3.2:3b"


def get_default_embedding_model() -> str:
    if is_gemini_embedding_provider():
        return os.getenv("GEMINI_EMBED_MODEL", gemini_service.DEFAULT_GEMINI_EMBED_MODEL)
    return os.getenv("OLLAMA_EMBED_MODEL", "nomic-embed-text")

OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")
OLLAMA_API_KEY = os.getenv("OLLAMA_API_KEY", "").strip()
OLLAMA_CONNECT_TIMEOUT = int(os.getenv("OLLAMA_CONNECT_TIMEOUT", "10"))
OLLAMA_TIMEOUT = int(os.getenv("OLLAMA_TIMEOUT", "120"))
OLLAMA_KEEP_ALIVE = os.getenv("OLLAMA_KEEP_ALIVE", "30m")
OLLAMA_MAX_TOKENS = int(os.getenv("OLLAMA_MAX_TOKENS", "512"))
OLLAMA_NUM_CTX = int(os.getenv("OLLAMA_NUM_CTX", "2048"))
OLLAMA_TEMPERATURE = float(os.getenv("OLLAMA_TEMPERATURE", "0.3"))

_validated_models = set()
_session = requests.Session()


def _get_headers():
    if OLLAMA_API_KEY:
        return {"Authorization": f"Bearer {OLLAMA_API_KEY}"}
    return {}

class OllamaError(Exception):
    pass

class OllamaUnavailableError(OllamaError):
    pass

class ModelNotFoundError(OllamaError):
    pass

class OllamaTimeoutError(OllamaError):
    pass

class OllamaRateLimitError(OllamaError):
    pass

class OllamaAuthError(OllamaError):
    pass

class OllamaInvalidRequestError(OllamaError):
    pass


def _raise_translated_gemini_error(err: gemini_service.GeminiError):
    if isinstance(err, gemini_service.GeminiTimeoutError):
        raise OllamaTimeoutError(str(err)) from err
    if isinstance(err, gemini_service.GeminiRateLimitError):
        raise OllamaRateLimitError(str(err)) from err
    if isinstance(err, gemini_service.GeminiAuthError):
        raise OllamaAuthError(str(err)) from err
    if isinstance(err, gemini_service.GeminiInvalidRequestError):
        raise OllamaInvalidRequestError(str(err)) from err
    if isinstance(err, gemini_service.GeminiModelNotFoundError):
        raise ModelNotFoundError(str(err)) from err
    if isinstance(err, gemini_service.GeminiUnavailableError):
        raise OllamaUnavailableError(str(err)) from err
    raise OllamaError(str(err)) from err

def _get_base_url():
    env_url = os.getenv("OLLAMA_BASE_URL", OLLAMA_BASE_URL).rstrip("/")
    try:
        from flask import has_app_context
        if has_app_context():
            from flask_jwt_extended import get_jwt_identity
            from ..models.settings import AppSettings
            uid = get_jwt_identity()
            owner_id = f"user_{uid}" if uid else "default"
            row = AppSettings.query.filter_by(owner_id=owner_id).first()
            if row and row.ollama_url:
                db_url = row.ollama_url.rstrip("/")
                # Prefer configured cloud OLLAMA_BASE_URL over stale localhost default
                if db_url != "http://localhost:11434" or env_url == "http://localhost:11434":
                    return db_url
    except Exception:
        pass
    return env_url


def _check_ollama_status():
    try:
        res = _session.get(f"{_get_base_url()}/api/tags", headers=_get_headers(), timeout=5)
        res.raise_for_status()
        return True
    except (ConnectionError, Timeout):
        return False
    except Exception:
        return False


def check_status():
    if is_gemini_llm_provider():
        return gemini_service.check_status()
    return _check_ollama_status()


def check_embedding_status():
    if is_gemini_embedding_provider():
        return gemini_service.check_status()
    return _check_ollama_status()

def list_models():
    if is_gemini_llm_provider():
        try:
            return gemini_service.list_models()
        except gemini_service.GeminiUnavailableError as e:
            raise OllamaUnavailableError(str(e))
        except gemini_service.GeminiError as e:
            raise OllamaError(str(e))
    try:
        res = _session.get(f"{_get_base_url()}/api/tags", headers=_get_headers(), timeout=10)
        res.raise_for_status()
        return res.json().get("models", [])
    except (ConnectionError, Timeout):
        raise OllamaUnavailableError("Ollama is not running on the configured URL.")
    except Exception as e:
        raise OllamaError(f"Failed to fetch models: {str(e)}")

def validate_model(model_name):
    if is_gemini_llm_provider():
        try:
            return gemini_service.validate_model(model_name)
        except gemini_service.GeminiUnavailableError as e:
            raise OllamaUnavailableError(str(e))
        except gemini_service.GeminiError as e:
            raise OllamaError(str(e))
    base_url = _get_base_url()
    cache_key = (base_url, model_name)
    if cache_key in _validated_models:
        return True
    try:
        res = _session.post(f"{base_url}/api/show", json={"name": model_name}, headers=_get_headers(), timeout=5)
        if res.status_code == 200:
            _validated_models.add(cache_key)
            return True
        return False
    except (ConnectionError, Timeout):
        raise OllamaUnavailableError("Cannot reach Ollama to validate model.")

def generate_embedding(text, model=None):
    if is_gemini_embedding_provider():
        try:
            return gemini_service.generate_embedding(text, model=model or get_default_embedding_model())
        except gemini_service.GeminiError as e:
            _raise_translated_gemini_error(e)

    model = model or get_default_embedding_model()
    if not validate_model(model):
        raise ModelNotFoundError(f"Embedding model '{model}' is not available locally.")

    base_url = _get_base_url()
    try:
        res = _session.post(
            f"{base_url}/api/embed",
            headers=_get_headers(),
            json={
                "model": model,
                "input": text,
                "keep_alive": OLLAMA_KEEP_ALIVE,
                "options": {"num_gpu": 0},
            },
            timeout=(OLLAMA_CONNECT_TIMEOUT, OLLAMA_TIMEOUT),
        )
        if res.status_code == 404:
            _validated_models.discard((base_url, model))
            raise ModelNotFoundError(f"Embedding model '{model}' is not available locally.")
        res.raise_for_status()
        return res.json()["embeddings"][0]
    except (ModelNotFoundError, OllamaUnavailableError):
        raise
    except ConnectionError:
        raise OllamaUnavailableError("Ollama is unavailable. Please ensure Ollama is running.")
    except Timeout:
        raise OllamaError("Embedding generation timed out.")
    except RequestException as e:
        raise OllamaError(f"Embedding generation failed: {str(e)}")

def generate_embeddings_batch(texts, model=None):
    """Generates embeddings for a list of texts in a single API call."""
    if is_gemini_embedding_provider():
        try:
            return gemini_service.generate_embeddings_batch(texts, model=model or get_default_embedding_model())
        except gemini_service.GeminiError as e:
            _raise_translated_gemini_error(e)

    model = model or get_default_embedding_model()
    if not validate_model(model):
        raise ModelNotFoundError(f"Embedding model '{model}' is not available locally.")

    base_url = _get_base_url()
    try:
        res = _session.post(
            f"{base_url}/api/embed",
            headers=_get_headers(),
            json={
                "model": model,
                "input": texts,
                "keep_alive": OLLAMA_KEEP_ALIVE,
                "options": {"num_gpu": 0},
            },
            timeout=(OLLAMA_CONNECT_TIMEOUT, OLLAMA_TIMEOUT),
        )
        if res.status_code == 404:
            _validated_models.discard((base_url, model))
            raise ModelNotFoundError(f"Embedding model '{model}' is not available locally.")
        res.raise_for_status()
        return res.json()["embeddings"]
    except (ModelNotFoundError, OllamaUnavailableError):
        raise
    except ConnectionError:
        raise OllamaUnavailableError("Ollama is unavailable. Please ensure Ollama is running.")
    except Timeout:
        raise OllamaError("Batch embedding generation timed out.")
    except RequestException as e:
        raise OllamaError(f"Batch embedding generation failed: {str(e)}")

def generate_chat(messages, model=None, stream=False, options=None, response_format=None):
    if is_gemini_llm_provider():
        try:
            return gemini_service.generate_chat(
                messages,
                model=model or get_default_generation_model(),
                stream=stream,
                options=options,
                response_format=response_format,
            )
        except gemini_service.GeminiError as e:
            _raise_translated_gemini_error(e)

    model = model or get_default_generation_model()
    if not validate_model(model):
        raise ModelNotFoundError(f"LLM '{model}' is not available locally.")

    merged_options = {
        "num_predict": OLLAMA_MAX_TOKENS,
        "num_ctx": OLLAMA_NUM_CTX,
        "temperature": OLLAMA_TEMPERATURE,
    }
    if options:
        merged_options.update(options)

    payload = {
        "model": model,
        "messages": messages,
        "stream": stream,
        "keep_alive": OLLAMA_KEEP_ALIVE,
        "options": merged_options,
    }
    if response_format:
        payload["format"] = response_format
        if response_format == "json":
            payload["think"] = False

    base_url = _get_base_url()
    try:
        res = _session.post(
            f"{base_url}/api/chat",
            headers=_get_headers(),
            json=payload,
            stream=stream,
            timeout=(OLLAMA_CONNECT_TIMEOUT, OLLAMA_TIMEOUT),
        )
        if res.status_code == 404:
            _validated_models.discard((base_url, model))
            res.close()
            raise ModelNotFoundError(f"LLM '{model}' is not available locally.")
        res.raise_for_status()
        if not stream:
            return res.json()
        return res
    except (ModelNotFoundError, OllamaUnavailableError):
        raise
    except ConnectionError:
        raise OllamaUnavailableError("Ollama is unavailable. Please ensure Ollama is running.")
    except Timeout:
        raise OllamaTimeoutError("Model generation timed out. The model may still be loading.")
    except HTTPError as e:
        raise OllamaError(f"Ollama returned an error: {str(e)}")
    except RequestException as e:
        raise OllamaError(f"Generation failed: {str(e)}")