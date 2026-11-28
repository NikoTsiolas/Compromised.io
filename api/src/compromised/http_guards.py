"""Response headers and request size limit for every API response (#14).

- Security headers: the API serves JSON only, so its content security policy allows nothing to
  load or run and nothing to frame it. HSTS asks browsers to use HTTPS only (ignored over plain
  HTTP in development).
- Caching: each route states its own Cache-Control. A response that states none (errors, the
  health check) is marked no-store, so a refusal or a 404 is never kept by a cache.
- Size: a request body over ``MAX_BODY_BYTES`` is refused with 413, by its declared length
  before anything is read, or as soon as a streamed body passes the cap. The largest legitimate
  body is a lookup of 20 names of 100 characters (under 9 KB even in 4-byte characters).
"""

import json

MAX_BODY_BYTES = 16 * 1024

SECURITY_HEADERS = [
    (b"x-content-type-options", b"nosniff"),
    (b"referrer-policy", b"no-referrer"),
    (b"x-frame-options", b"DENY"),
    (b"strict-transport-security", b"max-age=63072000; includeSubDomains"),
]
JSON_ONLY_CSP = (b"content-security-policy", b"default-src 'none'; frame-ancestors 'none'")
# FastAPI's interactive documentation pages (development only) load scripts and styles.
DOCS_PATHS = ("/docs", "/redoc")


class BodyTooLarge(Exception):
    pass


class HttpGuards:
    def __init__(self, app, max_body_bytes: int = MAX_BODY_BYTES):
        self.app = app
        self.max = max_body_bytes

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        csp = not scope["path"].startswith(DOCS_PATHS)

        async def send_with_headers(message):
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                names = {k.lower() for k, _ in headers}
                headers += [h for h in SECURITY_HEADERS if h[0] not in names]
                if csp and JSON_ONLY_CSP[0] not in names:
                    headers.append(JSON_ONLY_CSP)
                if b"cache-control" not in names:
                    headers.append((b"cache-control", b"no-store"))
                message = {**message, "headers": headers}
            await send(message)

        declared = dict(scope["headers"]).get(b"content-length", b"")
        if declared.isdigit() and int(declared) > self.max:
            return await self._too_large(send_with_headers)

        received = 0

        async def capped_receive():
            nonlocal received
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > self.max:
                    raise BodyTooLarge
            return message

        started = False

        async def tracking_send(message):
            nonlocal started
            started = started or message["type"] == "http.response.start"
            await send_with_headers(message)

        try:
            await self.app(scope, capped_receive, tracking_send)
        except BodyTooLarge:
            if not started:
                await self._too_large(send_with_headers)

    async def _too_large(self, send):
        body = json.dumps({"detail": "Request body too large."}).encode()
        await send(
            {
                "type": "http.response.start",
                "status": 413,
                "headers": [
                    (b"content-type", b"application/json"),
                    (b"content-length", str(len(body)).encode()),
                ],
            }
        )
        await send({"type": "http.response.body", "body": body})
