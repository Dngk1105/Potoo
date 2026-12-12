"""Background cut with MediaPipe selfie segmenter. One instance per job (not thread-safe)."""

import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks.python import BaseOptions, vision

from .compose import HALF_H, OUT_W, letterbox_frame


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
        """Any size -> 360x640 RGB with aspect ratio preserved (letterboxed)."""
        pic, _ = letterbox_frame(rgb)
        return pic

    def mask(self, rgb_inner: np.ndarray) -> np.ndarray:
        """RGB -> float32 person confidence matching rgb_inner's height and width."""
        h, w = rgb_inner.shape[:2]
        img = mp.Image(image_format=mp.ImageFormat.SRGB, data=np.ascontiguousarray(rgb_inner))
        res = self._seg.segment(img)
        m = res.confidence_masks[-1].numpy_view()  # last channel = person
        if m.shape != (h, w):
            m = cv2.resize(m, (w, h), interpolation=cv2.INTER_LINEAR)
        return m

    def segment_frame(self, rgb: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
        """Any size -> (360x640 RGB letterboxed, 360x640 float32 mask with 0 on bars)."""
        pic, (x0, y0, nw, nh) = letterbox_frame(rgb)
        if (x0, y0, nw, nh) == (0, 0, OUT_W, HALF_H):
            return pic, self.mask(pic)
        inner_mask = self.mask(pic[y0 : y0 + nh, x0 : x0 + nw])
        full_mask = np.zeros((HALF_H, OUT_W), dtype=np.float32)
        full_mask[y0 : y0 + nh, x0 : x0 + nw] = inner_mask
        return pic, full_mask

    def close(self) -> None:
        self._seg.close()
