import json
import os
import logging
import time
import requests
from requests.exceptions import ConnectionError, Timeout, RequestException

logger = logging.getLogger(__name__)

GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta"
GEMINI_TIMEOUT = int(os.getenv("GEMINI_TIMEOUT", "120"))
GEMINI_CONNECT_TIMEOUT = int(os.getenv("GEMINI_CONNECT_TIMEOUT", "10"))
GEMINI_MAX_RETRIES = max(0, int(os.getenv("GEMINI_MAX_RETRIES", "2")))
DEFAULT_GEMINI_GEN_MODEL = os.getenv("GEMINI_GEN_MODEL", "gemini-3.5-flash-lite")
DEFAULT_GEMINI_EMBED_MODEL = os.getenv("GEMINI_EMBED_MODEL", "gemini-embedding-001")
EMBEDDING_DIM = int(os.getenv("EMBEDDING_DIM", "768"))
MAX_OUTPUT_TOKENS_LIMIT = int(os.getenv("MAX_OUTPUT_TOKENS_LIMIT", "2048"))

_session = requests.Session()


class GeminiError(Exception):
    pass


class GeminiUnavailableError(GeminiError):
    pass


class GeminiModelNotFoundError(GeminiError):
    pass


class GeminiTimeoutError(GeminiError):
    pass


class GeminiRateLimitError(GeminiError):
    pass


class GeminiAuthError(GeminiError):
    pass


class GeminiInvalidRequestError(GeminiError):
    pass


_RETRYABLE_STATUS_CODES = {429, 500, 502, 503, 504}


def _request_with_retry(method: str, url: str, *, operation: str, model: str, **kwargs) -> requests.Response:
    """Execute an HTTP request with bounded retries for safe transient errors only."""
    max_attempts = 1 + GEMINI_MAX_RETRIES
    last_exc = None
    for attempt in range(1, max_attempts + 1):
        started = time.monotonic()
        try:
            res = _session.request(method, url, **kwargs)
            elapsed = time.monotonic() - started
            if res.status_code in _RETRYABLE_STATUS_CODES and attempt < max_attempts:
                category = "rate_limit" if res.status_code == 429 else f"http_{res.status_code}"
                logger.warning(
                    "Gemini %s transient failure (%s) in %.2fs [model=%s, attempt=%d/%d]",
                    operation, category, elapsed, model, attempt, max_attempts,
                )
                res.close()
                time.sleep(min(2 ** (attempt - 1), 4))
                continue
            return res
        except ConnectionError as e:
            elapsed = time.monotonic() - started
            last_exc = e
            logger.warning(
                "Gemini %s connection error after %.2fs [model=%s, attempt=%d/%d]",
                operation, elapsed, model, attempt, max_attempts,
            )
            if attempt < max_attempts:
                time.sleep(min(2 ** (attempt - 1), 4))
                continue
            raise GeminiUnavailableError("Cannot connect to Google Gemini API.") from e
        except Timeout as e:
            elapsed = time.monotonic() - started
            logger.warning(
                "Gemini %s timed out (read_timeout) after %.2fs [model=%s, timeout=%ss]",
                operation, elapsed, model, GEMINI_TIMEOUT,
            )
            raise GeminiTimeoutError(
                "Gemini generation timed out. Try a smaller document scope (e.g., Selected Pages or a specific topic) and retry."
            ) from e
    raise GeminiUnavailableError("Cannot connect to Google Gemini API.") from last_exc


def _get_api_key() -> str:
    key = (os.getenv("GEMINI_API_KEY") or "").strip()
    if not key:
        raise GeminiUnavailableError(
            "GEMINI_API_KEY is not configured on the backend."
        )
    return key


def _normalize_model_name(model_name: str, default_model: str) -> str:
    name = (model_name or "").strip()
    if not name or name in ("llama3.2:3b", "qwen3:4b", "qwen2.5:3b", "nomic-embed-text"):
        return default_model
    if name.startswith("models/"):
        name = name[len("models/"):]
    return name


def check_status() -> bool:
    key = (os.getenv("GEMINI_API_KEY") or "").strip()
    if not key:
        return False
    try:
        res = _session.get(
            f"{GEMINI_API_BASE}/models",
            params={"key": key, "pageSize": 1},
            timeout=5,
        )
        return res.status_code == 200
    except Exception:
        return False


def list_models() -> list[dict]:
    key = _get_api_key()
    try:
        res = _session.get(
            f"{GEMINI_API_BASE}/models",
            params={"key": key, "pageSize": 50},
            timeout=10,
        )
        res.raise_for_status()
        models = res.json().get("models", [])
        return [
            {
                "name": (m.get("name") or "").replace("models/", ""),
                "displayName": m.get("displayName"),
                "supportedGenerationMethods": m.get("supportedGenerationMethods", []),
            }
            for m in models
        ]
    except (ConnectionError, Timeout):
        raise GeminiUnavailableError("Cannot reach Google Gemini API.")
    except RequestException as e:
        raise GeminiError(f"Failed to list Gemini models: {str(e)}")


def validate_model(model_name: str) -> bool:
    key = _get_api_key()
    model = _normalize_model_name(model_name, DEFAULT_GEMINI_GEN_MODEL)
    try:
        res = _session.get(
            f"{GEMINI_API_BASE}/models/{model}",
            params={"key": key},
            timeout=5,
        )
        return res.status_code == 200
    except (ConnectionError, Timeout):
        raise GeminiUnavailableError("Cannot reach Google Gemini API to validate model.")


def _extract_safe_error_info(res: requests.Response) -> tuple[str, str]:
    """Extract only safe API error status/message fields without exposing keys or prompts."""
    api_status = ""
    detail = ""
    try:
        err = res.json().get("error", {})
        if isinstance(err, dict):
            api_status = str(err.get("status") or "")[:64]
            detail = str(err.get("message") or "")[:200]
    except Exception:
        detail = (res.text or "")[:200]
    return api_status, detail


def _raise_for_gemini_status(
    res: requests.Response,
    model: str,
    *,
    operation: str = "request",
    elapsed: float | None = None,
) -> None:
    api_status, detail = _extract_safe_error_info(res)
    elapsed_str = f"{elapsed:.2f}s" if elapsed is not None else "n/a"

    if res.status_code == 404:
        category = "model_not_found"
        logger.warning(
            "Gemini %s failed [http=%s, category=%s, api_status=%s, model=%s, elapsed=%s]",
            operation, res.status_code, category, api_status or "NOT_FOUND", model, elapsed_str,
        )
        raise GeminiModelNotFoundError(f"Gemini model '{model}' was not found.")
    if res.status_code in (401, 403):
        category = "auth_or_permission"
        logger.warning(
            "Gemini %s failed [http=%s, category=%s, api_status=%s, model=%s, elapsed=%s]",
            operation, res.status_code, category, api_status or "PERMISSION_DENIED", model, elapsed_str,
        )
        raise GeminiAuthError("Gemini API authentication or permission failed. Check GEMINI_API_KEY configuration.")
    if res.status_code == 429:
        category = "rate_limit"
        logger.warning(
            "Gemini %s failed [http=%s, category=%s, api_status=%s, model=%s, elapsed=%s]",
            operation, res.status_code, category, api_status or "RESOURCE_EXHAUSTED", model, elapsed_str,
        )
        raise GeminiRateLimitError("Gemini API rate limit reached. Please wait a moment and try again.")
    if res.status_code == 400:
        category = "invalid_request"
        logger.warning(
            "Gemini %s failed [http=%s, category=%s, api_status=%s, model=%s, elapsed=%s, detail=%s]",
            operation, res.status_code, category, api_status or "INVALID_ARGUMENT", model, elapsed_str, detail,
        )
        raise GeminiInvalidRequestError(
            f"Gemini rejected the request ({detail or 'invalid request or token limit exceeded'})."
        )
    if res.status_code >= 500:
        category = "provider_outage"
        logger.warning(
            "Gemini %s failed [http=%s, category=%s, api_status=%s, model=%s, elapsed=%s, detail=%s]",
            operation, res.status_code, category, api_status or "UNAVAILABLE", model, elapsed_str, detail,
        )
        if res.status_code == 503 or "high demand" in detail.lower():
            raise GeminiUnavailableError(
                "Gemini API is temporarily experiencing high demand (HTTP 503). Please try again shortly."
            )
        raise GeminiUnavailableError(
            f"Gemini API is temporarily unavailable (HTTP {res.status_code}). Please try again shortly."
        )
    if not res.ok:
        category = "api_error"
        logger.warning(
            "Gemini %s failed [http=%s, category=%s, api_status=%s, model=%s, elapsed=%s, detail=%s]",
            operation, res.status_code, category, api_status or "ERROR", model, elapsed_str, detail,
        )
        raise GeminiError(f"Gemini API error ({res.status_code}): {detail or 'Request failed'}")


def generate_embedding(text: str, model: str | None = None) -> list[float]:
    key = _get_api_key()
    resolved_model = _normalize_model_name(model, DEFAULT_GEMINI_EMBED_MODEL)
    try:
        res = _session.post(
            f"{GEMINI_API_BASE}/models/{resolved_model}:embedContent",
            params={"key": key},
            json={
                "model": f"models/{resolved_model}",
                "content": {"parts": [{"text": text}]},
                "outputDimensionality": EMBEDDING_DIM,
            },
            timeout=(GEMINI_CONNECT_TIMEOUT, GEMINI_TIMEOUT),
        )
        _raise_for_gemini_status(res, resolved_model)
        return res.json()["embedding"]["values"]
    except (GeminiError, GeminiUnavailableError, GeminiModelNotFoundError):
        raise
    except ConnectionError:
        raise GeminiUnavailableError("Cannot connect to Google Gemini embedding API.")
    except Timeout:
        raise GeminiError("Gemini embedding request timed out.")
    except RequestException as e:
        raise GeminiError(f"Gemini embedding failed: {str(e)}")


def generate_embeddings_batch(texts: list[str], model: str | None = None) -> list[list[float]]:
    if not texts:
        return []
    key = _get_api_key()
    resolved_model = _normalize_model_name(model, DEFAULT_GEMINI_EMBED_MODEL)
    payload = {
        "requests": [
            {
                "model": f"models/{resolved_model}",
                "content": {"parts": [{"text": t}]},
                "outputDimensionality": EMBEDDING_DIM,
            }
            for t in texts
        ]
    }
    try:
        res = _session.post(
            f"{GEMINI_API_BASE}/models/{resolved_model}:batchEmbedContents",
            params={"key": key},
            json=payload,
            timeout=(GEMINI_CONNECT_TIMEOUT, GEMINI_TIMEOUT),
        )
        _raise_for_gemini_status(res, resolved_model)
        return [item["values"] for item in res.json()["embeddings"]]
    except (GeminiError, GeminiUnavailableError, GeminiModelNotFoundError):
        raise
    except ConnectionError:
        raise GeminiUnavailableError("Cannot connect to Google Gemini embedding API.")
    except Timeout:
        raise GeminiError("Gemini batch embedding request timed out.")
    except RequestException as e:
        raise GeminiError(f"Gemini batch embedding failed: {str(e)}")


def _convert_messages(messages: list[dict]) -> tuple[dict | None, list[dict]]:
    system_parts = []
    contents = []
    for msg in messages:
        role = (msg.get("role") or "user").lower()
        content = msg.get("content") or ""
        if not content:
            continue
        if role == "system":
            system_parts.append({"text": content})
        elif role == "assistant":
            contents.append({"role": "model", "parts": [{"text": content}]})
        else:
            contents.append({"role": "user", "parts": [{"text": content}]})

    if not contents:
        contents.append({"role": "user", "parts": [{"text": "Hello"}]})

    system_instruction = {"parts": system_parts} if system_parts else None
    return system_instruction, contents


class _GeminiStreamAdapter:
    """Adapts Gemini SSE events to Ollama-style JSON lines for chat.py."""

    def __init__(self, response: requests.Response):
        self._response = response

    def iter_lines(self, chunk_size: int = 1):
        prompt_tokens = None
        output_tokens = None
        for raw_line in self._response.iter_lines(chunk_size=chunk_size):
            if not raw_line:
                continue
            line = raw_line.decode("utf-8", errors="ignore").strip()
            if not line.startswith("data: "):
                continue
            payload_str = line[6:].strip()
            if not payload_str:
                continue
            try:
                data = json.loads(payload_str)
            except json.JSONDecodeError:
                continue

            usage = data.get("usageMetadata") or {}
            if "promptTokenCount" in usage:
                prompt_tokens = usage["promptTokenCount"]
            if "candidatesTokenCount" in usage:
                output_tokens = usage["candidatesTokenCount"]

            candidates = data.get("candidates") or []
            if candidates:
                parts = (candidates[0].get("content") or {}).get("parts") or []
                text_chunk = "".join(p.get("text", "") for p in parts if isinstance(p, dict))
                if text_chunk:
                    yield json.dumps({
                        "message": {"role": "assistant", "content": text_chunk},
                        "done": False,
                    }).encode("utf-8")

        yield json.dumps({
            "message": {"role": "assistant", "content": ""},
            "done": True,
            "prompt_eval_count": prompt_tokens,
            "eval_count": output_tokens,
        }).encode("utf-8")

    def close(self):
        self._response.close()


def generate_chat(messages, model=None, stream=False, options=None, response_format=None):
    key = _get_api_key()
    resolved_model = _normalize_model_name(model, DEFAULT_GEMINI_GEN_MODEL)
    system_instruction, contents = _convert_messages(messages)

    opts = options or {}
    requested_max = int(opts.get("num_predict", 512))
    max_tokens = max(1, min(requested_max, MAX_OUTPUT_TOKENS_LIMIT))
    temperature = float(opts.get("temperature", 0.3))

    generation_config = {
        "temperature": temperature,
        "maxOutputTokens": max_tokens,
    }
    if response_format == "json":
        generation_config["responseMimeType"] = "application/json"

    payload = {
        "contents": contents,
        "generationConfig": generation_config,
    }
    if system_instruction:
        payload["system_instruction"] = system_instruction

    endpoint = (
        f"{GEMINI_API_BASE}/models/{resolved_model}:streamGenerateContent"
        if stream
        else f"{GEMINI_API_BASE}/models/{resolved_model}:generateContent"
    )
    params = {"key": key, "alt": "sse"} if stream else {"key": key}

    started = time.monotonic()
    try:
        res = _request_with_retry(
            "POST",
            endpoint,
            operation="generate_chat_stream" if stream else "generate_chat",
            model=resolved_model,
            params=params,
            json=payload,
            stream=stream,
            timeout=(GEMINI_CONNECT_TIMEOUT, GEMINI_TIMEOUT),
        )
        if res.status_code != 200:
            try:
                _raise_for_gemini_status(
                    res,
                    resolved_model,
                    operation="generate_chat_stream" if stream else "generate_chat",
                    elapsed=time.monotonic() - started,
                )
            finally:
                res.close()

        if stream:
            return _GeminiStreamAdapter(res)

        data = res.json()
        candidates = data.get("candidates") or []
        if not candidates:
            raise GeminiError("Gemini returned no response candidates.")
        parts = (candidates[0].get("content") or {}).get("parts") or []
        content = "".join(p.get("text", "") for p in parts if isinstance(p, dict))
        return {"message": {"role": "assistant", "content": content}}
    except (
        GeminiError,
        GeminiUnavailableError,
        GeminiModelNotFoundError,
        GeminiTimeoutError,
        GeminiRateLimitError,
        GeminiAuthError,
        GeminiInvalidRequestError,
    ):
        raise
    except RequestException as e:
        raise GeminiError(f"Gemini generation failed: {str(e)}")
