"""Measurement-only helpers. Uses the LOCAL dev key of LiveKit (devkey); never put this in the worker."""

import os
import time

import numpy as np
from livekit import api

URL = os.environ.get("LK_URL", "ws://127.0.0.1:7880")
KEY = os.environ.get("LK_KEY", "devkey")
SECRET = os.environ.get("LK_SECRET", "secret")
BITS = 32
BLOCK = 16


def token(identity: str, room: str, publish: bool = True, ttl_s: int = 3600) -> str:
    import datetime

    return (
        api.AccessToken(KEY, SECRET)
        .with_identity(identity)
        .with_ttl(datetime.timedelta(seconds=ttl_s))
        .with_grants(api.VideoGrants(room_join=True, room=room, can_publish=publish, can_subscribe=True))
        .to_jwt()
    )


def stamp(frame: np.ndarray, ms: int | None = None) -> None:
    """Draw a 32-bit millisecond stamp as 16px black/white blocks along the top edge."""
    v = (int(time.time() * 1000) if ms is None else ms) & 0xFFFFFFFF
    for i in range(BITS):
        frame[0:BLOCK, i * BLOCK : (i + 1) * BLOCK] = 255 if (v >> (BITS - 1 - i)) & 1 else 0


def read_stamp(frame: np.ndarray) -> int:
    v = 0
    for i in range(BITS):
        c = frame[BLOCK // 2, i * BLOCK + BLOCK // 2].astype(int).mean()
        v = (v << 1) | (1 if c > 127 else 0)
    return v


def latency_ms(stamp_ms: int, now_ms: int | None = None) -> int:
    now = int(time.time() * 1000) if now_ms is None else now_ms
    return (now - stamp_ms) & 0xFFFFFFFF
