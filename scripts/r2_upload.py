#!/usr/bin/env python3
"""
Zero-dependency Cloudflare R2 (S3-compatible AWS SigV4) object uploader.
Pure Python standard library — keeps BillyLoops CI fast and dependency-free.

Required environment variables (GitHub Actions Secrets / Variables):
  R2_ACCOUNT_ID         Cloudflare 32-char Account ID
  R2_ACCESS_KEY_ID      R2 S3 API Access Key ID
  R2_SECRET_ACCESS_KEY  R2 S3 API Secret Access Key
  R2_BUCKET_NAME        Bucket name (e.g. billyloops-media)
  R2_PUBLIC_BASE_URL    Public HTTPS base URL (e.g. https://media.billyloops.com or https://pub-xxx.r2.dev)
"""

from __future__ import annotations

import datetime as dt
import hashlib
import hmac
import os
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

USER_AGENT = "BillyLoopsR2Uploader/1.0 (+https://billyloops.com)"


def r2_config_from_env() -> dict[str, str]:
    return {
        "account_id": os.environ.get("R2_ACCOUNT_ID", "").strip(),
        "access_key_id": os.environ.get("R2_ACCESS_KEY_ID", "").strip(),
        "secret_access_key": os.environ.get("R2_SECRET_ACCESS_KEY", "").strip(),
        "bucket": os.environ.get("R2_BUCKET_NAME", "").strip(),
        "public_base_url": os.environ.get("R2_PUBLIC_BASE_URL", "").strip().rstrip("/"),
    }


def missing_r2_env_vars(cfg: dict[str, str] | None = None) -> list[str]:
    c = cfg if cfg is not None else r2_config_from_env()
    mapping = [
        ("R2_ACCOUNT_ID", c.get("account_id", "")),
        ("R2_ACCESS_KEY_ID", c.get("access_key_id", "")),
        ("R2_SECRET_ACCESS_KEY", c.get("secret_access_key", "")),
        ("R2_BUCKET_NAME", c.get("bucket", "")),
        ("R2_PUBLIC_BASE_URL", c.get("public_base_url", "")),
    ]
    missing = [name for name, val in mapping if not val]
    pub = c.get("public_base_url", "")
    if pub and not pub.startswith("https://"):
        missing.append("R2_PUBLIC_BASE_URL(must start with https://)")
    return missing


def is_r2_configured(cfg: dict[str, str] | None = None) -> bool:
    return len(missing_r2_env_vars(cfg)) == 0


def _hmac_sha256(key: bytes, msg: str) -> bytes:
    return hmac.new(key, msg.encode("utf-8"), hashlib.sha256).digest()


def _sigv4_signing_key(secret_key: str, date_stamp: str, region: str = "auto", service: str = "s3") -> bytes:
    k_date = _hmac_sha256(("AWS4" + secret_key).encode("utf-8"), date_stamp)
    k_region = _hmac_sha256(k_date, region)
    k_service = _hmac_sha256(k_region, service)
    return _hmac_sha256(k_service, "aws4_request")


def build_sigv4_put_request(
    *,
    account_id: str,
    access_key_id: str,
    secret_access_key: str,
    bucket: str,
    object_key: str,
    payload: bytes,
    content_type: str = "audio/mpeg",
    cache_control: str = "public, max-age=31536000, immutable",
    now_utc: dt.datetime | None = None,
) -> tuple[str, dict[str, str]]:
    """Build signed HTTPS URL and headers for a Cloudflare R2 S3 PutObject call."""
    moment = (now_utc or dt.datetime.now(dt.timezone.utc)).astimezone(dt.timezone.utc)
    amz_date = moment.strftime("%Y%m%dT%H%M%SZ")
    date_stamp = moment.strftime("%Y%m%d")
    region = "auto"
    service = "s3"

    clean_key = object_key.lstrip("/")
    host = f"{account_id}.r2.cloudflarestorage.com"
    encoded_bucket = urllib.parse.quote(bucket, safe="-_.~")
    encoded_key = urllib.parse.quote(clean_key, safe="/-_.~")
    canonical_uri = f"/{encoded_bucket}/{encoded_key}"
    url = f"https://{host}{canonical_uri}"

    payload_hash = hashlib.sha256(payload).hexdigest()
    canonical_headers_map = {
        "cache-control": cache_control,
        "content-type": content_type,
        "host": host,
        "x-amz-content-sha256": payload_hash,
        "x-amz-date": amz_date,
    }
    sorted_keys = sorted(canonical_headers_map.keys())
    canonical_headers = "".join(f"{k}:{canonical_headers_map[k]}\n" for k in sorted_keys)
    signed_headers = ";".join(sorted_keys)

    canonical_request = "\n".join([
        "PUT",
        canonical_uri,
        "",
        canonical_headers,
        signed_headers,
        payload_hash,
    ])
    credential_scope = f"{date_stamp}/{region}/{service}/aws4_request"
    string_to_sign = "\n".join([
        "AWS4-HMAC-SHA256",
        amz_date,
        credential_scope,
        hashlib.sha256(canonical_request.encode("utf-8")).hexdigest(),
    ])

    signing_key = _sigv4_signing_key(secret_access_key, date_stamp, region, service)
    signature = hmac.new(signing_key, string_to_sign.encode("utf-8"), hashlib.sha256).hexdigest()
    auth_header = (
        f"AWS4-HMAC-SHA256 Credential={access_key_id}/{credential_scope}, "
        f"SignedHeaders={signed_headers}, Signature={signature}"
    )

    headers = {
        "Authorization": auth_header,
        "Cache-Control": cache_control,
        "Content-Type": content_type,
        "User-Agent": USER_AGENT,
        "x-amz-content-sha256": payload_hash,
        "x-amz-date": amz_date,
    }
    return url, headers


def _scrub(msg: str, cfg: dict[str, str]) -> str:
    text = str(msg or "")
    for secret in (cfg.get("secret_access_key", ""), cfg.get("access_key_id", "")):
        if secret:
            text = text.replace(secret, "[REDACTED]")
    return text


def upload_file_to_r2(
    local_path: Path,
    object_key: str,
    *,
    content_type: str = "audio/mpeg",
    cache_control: str = "public, max-age=31536000, immutable",
    cfg: dict[str, str] | None = None,
    now_utc: dt.datetime | None = None,
    urlopen=urllib.request.urlopen,
) -> dict:
    """Upload a local file to Cloudflare R2 and return its public HTTPS URL."""
    c = cfg if cfg is not None else r2_config_from_env()
    missing = missing_r2_env_vars(c)
    if missing:
        return {"ok": False, "reason": f"Missing R2 config: {', '.join(missing)}"}

    src = Path(local_path)
    if not src.is_file():
        return {"ok": False, "reason": f"Local file missing: {src}"}
    payload = src.read_bytes()
    if not payload:
        return {"ok": False, "reason": "Cannot upload empty file"}

    clean_key = object_key.lstrip("/")
    url, headers = build_sigv4_put_request(
        account_id=c["account_id"],
        access_key_id=c["access_key_id"],
        secret_access_key=c["secret_access_key"],
        bucket=c["bucket"],
        object_key=clean_key,
        payload=payload,
        content_type=content_type,
        cache_control=cache_control,
        now_utc=now_utc,
    )
    req = urllib.request.Request(url, data=payload, headers=headers, method="PUT")
    try:
        with urlopen(req, timeout=120) as resp:
            status = getattr(resp, "status", 200)
            etag = ""
            resp_headers = getattr(resp, "headers", None)
            if resp_headers is not None:
                etag = str(resp_headers.get("ETag") or "").strip('"')
        if int(status) not in (200, 201, 204):
            return {"ok": False, "reason": f"Unexpected R2 HTTP status {status}"}
        public_url = f"{c['public_base_url']}/{clean_key}"
        return {
            "ok": True,
            "public_url": public_url,
            "object_key": clean_key,
            "bytes": len(payload),
            "etag": etag,
        }
    except urllib.error.HTTPError as exc:
        body = ""
        try:
            body = exc.read().decode("utf-8", errors="replace")[:240]
        except Exception:
            pass
        return {"ok": False, "reason": _scrub(f"R2 HTTP {exc.code}: {body}", c)}
    except Exception as exc:
        return {"ok": False, "reason": _scrub(f"R2 upload error: {exc}", c)}
