"""Background cut with MediaPipe selfie segmenter. One instance per job (not thread-safe)."""

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import BaseOptions, vision

from .compose import HALF_H, OUT_W


class Segmenter:
    def __init__(self, model_path: str):
        opts = vision.ImageSegmenterOptions(
            base_options=BaseOptions(model_asset_path=model_path),
            running_mode=vision.RunningMode.IMAGE,
            output_confidence_masks=True,
            output_category_mask=False,
        )
        self._seg = vision.ImageSegmenter.create_from_options(opts)

    def prepare(self, rgb: np.ndarray) -> np.ndarray:
        """Any size -> 360x640 RGB."""
        if rgb.shape[:2] == (HALF_H, OUT_W):
            return rgb
        return cv2.resize(rgb, (OUT_W, HALF_H), interpolation=cv2.INTER_AREA)

    def mask(self, rgb360: np.ndarray) -> np.ndarray:
        """360x640 RGB -> float32 360x640 person confidence."""
        img = mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(rgb360))
        res = self._seg.segment(img)
        m = res.confidence_masks[-1].numpy_view()  # last channel = person
        if m.shape != (HALF_H, OUT_W):
            m = cv2.resize(m, (OUT_W, HALF_H), interpolation=cv2.INTER_LINEAR)
        return m

    def close(self) -> None:
        self._seg.close()
