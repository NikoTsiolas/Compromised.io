"""Run the API in production: python -m compromised.serve

Listens on $PORT (Railway sets it; default 8000) on every interface, with JSON logs
(compromised.logs). uvicorn's own access log and its reading of X-Forwarded-For are off: the
API logs requests itself without query strings, and decides who a client is in
compromised.ratelimit.
"""

import os

import uvicorn

from compromised import logs


def main() -> None:
    logs.configure()
    uvicorn.run(
        "compromised.api:create_app",
        factory=True,
        host=os.environ.get("HOST", "0.0.0.0"),
        port=int(os.environ.get("PORT", "8000")),
        log_config=None,
        access_log=False,
        proxy_headers=False,
        server_header=False,
    )


if __name__ == "__main__":
    main()
