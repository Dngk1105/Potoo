"""Self-measure how many people one machine can serve at the target fps."""

import time

import numpy as np

from .compose import HALF_H, OUT_W
from .segmenter import Segmenter

MAX_PER_PROCESS = 4  # past this one Python process (GIL) drops frames, see docs/design/effect-worker.md
SAFETY = 0.7  # keep headroom for encode/decode, which this loop does not measure


def measure_ms(model_path: str, frames: int = 60) -> float:
    seg = Segmenter(model_path)
    rgb = np.random.default_rng(0).integers(0, 255, (HALF_H, OUT_W, 3), dtype=np.uint8)
    for _ in range(5):
        seg.mask(rgb)
    t0 = time.perf_counter()
    for _ in range(frames):
        seg.mask(rgb)
    seg.close()
    return (time.perf_counter() - t0) * 1000 / frames


def capacity_from_ms(ms_per_frame: float, fps: int, cores: int = 1) -> int:
    """Pure: single-thread segmentation cost -> people. From 1 to MAX_PER_PROCESS."""
    per_person = ms_per_frame * fps / 1000.0  # fraction of one core
    return min(MAX_PER_PROCESS, max(1, int(cores * SAFETY / per_person)))


def measure_capacity(model_path: str, fps: int) -> int:
    import os

    return capacity_from_ms(measure_ms(model_path), fps, os.cpu_count() or 1)
