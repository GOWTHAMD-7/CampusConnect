import copy
import os
import threading
import time
from typing import Any, Callable


class TTLCache:
    """Thread-safe in-memory TTL cache to prevent external scraper API rate limits."""

    def __init__(self, default_ttl_seconds: int | None = None):
        self._store: dict[str, tuple[float, Any]] = {}
        self._lock = threading.Lock()
        self._default_ttl = (
            default_ttl_seconds
            if default_ttl_seconds is not None
            else int(os.getenv("SCRAPER_CACHE_TTL_SECONDS", "900"))
        )

    def get(self, key: str) -> Any | None:
        now = time.monotonic()
        with self._lock:
            entry = self._store.get(key)
            if not entry:
                return None
            expires_at, value = entry
            if now >= expires_at:
                del self._store[key]
                return None
            return copy.deepcopy(value)

    def set(self, key: str, value: Any, ttl_seconds: int | None = None) -> None:
        ttl = self._default_ttl if ttl_seconds is None else ttl_seconds
        if ttl <= 0:
            return
        expires_at = time.monotonic() + ttl
        with self._lock:
            self._store[key] = (expires_at, copy.deepcopy(value))

    def get_or_fetch(self, key: str, fetcher: Callable[[], Any], ttl_seconds: int | None = None) -> tuple[Any, bool]:
        cached = self.get(key)
        if cached is not None:
            return cached, True
        fresh = fetcher()
        if isinstance(fresh, dict) and "error" not in fresh:
            self.set(key, fresh, ttl_seconds=ttl_seconds)
        return fresh, False

    def clear(self) -> None:
        with self._lock:
            self._store.clear()


scraper_cache = TTLCache()
