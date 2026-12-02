"""Pure ASGI sliding-window rate limiting middleware for API protection."""

from __future__ import annotations

import time
from collections import defaultdict, deque
from threading import Lock

from fastapi.responses import JSONResponse


class RateLimitMiddleware:
    """Per-client sliding-window rate limiter implemented as pure ASGI middleware."""

    def __init__(self, app, max_requests: int = 120, window_seconds: int = 60):
        self.app = app
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._buckets: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        path = scope.get("path", "")
        if path in ("/health", "/docs", "/openapi.json"):
            await self.app(scope, receive, send)
            return

        client = scope.get("client")
        client_host = client[0] if client else "unknown"
        now = time.monotonic()
        cutoff = now - self.window_seconds

        with self._lock:
            bucket = self._buckets[client_host]
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= self.max_requests:
                resp = JSONResponse(
                    status_code=429,
                    content={"detail": "Rate limit exceeded. Please wait before sending more requests."},
                )
                await resp(scope, receive, send)
                return
            bucket.append(now)
            remaining = max(0, self.max_requests - len(bucket))

        async def send_with_headers(message):
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                headers.append((b"x-ratelimit-limit", str(self.max_requests).encode("ascii")))
                headers.append((b"x-ratelimit-remaining", str(remaining).encode("ascii")))
                message = {**message, "headers": headers}
            await send(message)

        await self.app(scope, receive, send_with_headers)
