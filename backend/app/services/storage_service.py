import io
import os
import tempfile
from contextlib import contextmanager
from flask import current_app, send_file, Response, abort


def _storage_backend() -> str:
    return (current_app.config.get("STORAGE_BACKEND") or "local").strip().lower()


def _s3_client():
    import boto3
    kwargs = {"region_name": current_app.config.get("S3_REGION") or "auto"}
    endpoint = current_app.config.get("S3_ENDPOINT_URL")
    if endpoint:
        kwargs["endpoint_url"] = endpoint
    access_key = current_app.config.get("S3_ACCESS_KEY_ID")
    secret_key = current_app.config.get("S3_SECRET_ACCESS_KEY")
    if access_key and secret_key:
        kwargs["aws_access_key_id"] = access_key
        kwargs["aws_secret_access_key"] = secret_key
    return boto3.client("s3", **kwargs)


def _is_s3_uri(storage_path: str) -> bool:
    return isinstance(storage_path, str) and storage_path.startswith("s3://")


def _parse_s3_uri(storage_path: str) -> tuple[str, str]:
    without_scheme = storage_path[5:]
    bucket, _, key = without_scheme.partition("/")
    return bucket, key


def is_safe_local_path(file_path: str) -> bool:
    if not file_path or _is_s3_uri(file_path):
        return False
    upload_root = os.path.realpath(current_app.config["UPLOAD_FOLDER"])
    target = os.path.realpath(file_path)
    return target == upload_root or target.startswith(upload_root + os.sep)


def validate_file_bytes_signature(header: bytes, ext: str) -> bool:
    if ext == "pdf":
        return header.startswith(b"%PDF-")
    if ext == "docx":
        return header.startswith(b"PK\x03\x04")
    if ext in ("txt", "md"):
        try:
            header.decode("utf-8")
            return True
        except UnicodeDecodeError:
            return False
    return False


def save_uploaded_file(file_storage, unique_filename: str, ext: str) -> tuple[str, int]:
    """Validate and persist an uploaded file to local persistent disk or S3-compatible storage."""
    backend = _storage_backend()
    if backend == "s3":
        bucket = current_app.config.get("S3_BUCKET")
        if not bucket:
            raise RuntimeError("STORAGE_BACKEND=s3 requires S3_BUCKET to be configured.")
        raw_bytes = file_storage.read()
        if not validate_file_bytes_signature(raw_bytes[:4096], ext):
            raise ValueError(f"File content does not match .{ext} format")
        prefix = current_app.config.get("S3_PREFIX") or "rag-documents"
        key = f"{prefix}/{unique_filename}" if prefix else unique_filename
        _s3_client().upload_fileobj(io.BytesIO(raw_bytes), bucket, key)
        return f"s3://{bucket}/{key}", len(raw_bytes)

    upload_folder = current_app.config["UPLOAD_FOLDER"]
    os.makedirs(upload_folder, exist_ok=True)
    file_path = os.path.join(upload_folder, unique_filename)
    file_storage.save(file_path)
    with open(file_path, "rb") as f:
        header = f.read(4096)
    if not validate_file_bytes_signature(header, ext):
        os.remove(file_path)
        raise ValueError(f"File content does not match .{ext} format")
    return file_path, os.path.getsize(file_path)


@contextmanager
def local_file_for_processing(storage_path: str, file_type: str):
    """Yield a readable local path for document extraction, cleaning up S3 temp files afterward."""
    if _is_s3_uri(storage_path):
        bucket, key = _parse_s3_uri(storage_path)
        suffix = f".{file_type}" if file_type else ""
        tmp = tempfile.NamedTemporaryFile(delete=False, suffix=suffix)
        tmp_path = tmp.name
        tmp.close()
        try:
            _s3_client().download_file(bucket, key, tmp_path)
            yield tmp_path
        finally:
            if os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                except OSError:
                    pass
    else:
        yield storage_path


def serve_document_file(doc):
    """Serve a stored document file inline from local persistent disk or S3."""
    if _is_s3_uri(doc.storage_path):
        bucket, key = _parse_s3_uri(doc.storage_path)
        obj = _s3_client().get_object(Bucket=bucket, Key=key)
        mimetype = "application/pdf" if doc.file_type == "pdf" else "application/octet-stream"
        return Response(
            obj["Body"].iter_chunks(chunk_size=65536),
            mimetype=mimetype,
            headers={
                "Content-Disposition": f'inline; filename="{doc.original_filename}"',
            },
        )

    if not is_safe_local_path(doc.storage_path) or not os.path.exists(doc.storage_path):
        abort(404)
    return send_file(doc.storage_path, as_attachment=False)


def delete_stored_file(storage_path: str) -> None:
    """Delete a stored document file from local persistent disk or S3."""
    if not storage_path:
        return
    if _is_s3_uri(storage_path):
        try:
            bucket, key = _parse_s3_uri(storage_path)
            _s3_client().delete_object(Bucket=bucket, Key=key)
        except Exception:
            pass
        return

    if is_safe_local_path(storage_path) and os.path.exists(storage_path):
        try:
            os.remove(storage_path)
        except OSError:
            pass
