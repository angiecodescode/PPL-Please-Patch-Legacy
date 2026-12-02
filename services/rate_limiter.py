import os
import threading
import time
from collections import defaultdict

from services.exceptions import RateLimitExceededError

RATE_LIMIT_MAX = int(os.getenv("PPL_RATE_LIMIT_MAX", "12"))
RATE_LIMIT_WINDOW_SEC = int(os.getenv("PPL_RATE_LIMIT_WINDOW_SEC", "900"))

_rate_limit_hits: dict[str, list[float]] = defaultdict(list)
_rate_limit_lock = threading.Lock()


def is_rate_limit_enabled() -> bool:
    return RATE_LIMIT_MAX > 0 and RATE_LIMIT_WINDOW_SEC > 0


def enforce_rate_limit(client_ip: str) -> None:
    if not is_rate_limit_enabled():
        return

    now = time.monotonic()
    cutoff = now - RATE_LIMIT_WINDOW_SEC

    with _rate_limit_lock:
        recent = [ts for ts in _rate_limit_hits[client_ip] if ts > cutoff]
        if len(recent) >= RATE_LIMIT_MAX:
            _rate_limit_hits[client_ip] = recent
            wait_minutes = max(1, RATE_LIMIT_WINDOW_SEC // 60)
            raise RateLimitExceededError(
                f"Public demo rate limit reached ({RATE_LIMIT_MAX} refactors per "
                f"{wait_minutes} minutes). Please wait a bit and try again."
            )
        recent.append(now)
        _rate_limit_hits[client_ip] = recent