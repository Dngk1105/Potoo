"""Pure frame helpers: build the 640x720 output (top: picture, bottom: black/white mask)."""

import numpy as np

OUT_W = 640
HALF_H = 360
OUT_H = HALF_H * 2


def mask_to_u8(mask: np.ndarray) -> np.ndarray:
    """Float mask in [0,1] (or uint8) -> uint8 0..255."""
    if mask.dtype == np.uint8:
        return mask
    return (np.clip(mask, 0.0, 1.0) * 255.0 + 0.5).astype(np.uint8)


def compose(rgb: np.ndarray, mask: np.ndarray) -> np.ndarray:
    """Stack picture (360x640x3) over mask (360x640, white = person) into 720x640x3 uint8."""
    if rgb.shape != (HALF_H, OUT_W, 3):
        raise ValueError(f"picture must be {HALF_H}x{OUT_W}x3, got {rgb.shape}")
    if mask.shape != (HALF_H, OUT_W):
        raise ValueError(f"mask must be {HALF_H}x{OUT_W}, got {mask.shape}")
    out = np.empty((OUT_H, OUT_W, 3), dtype=np.uint8)
    out[:HALF_H] = rgb
    out[HALF_H:] = mask_to_u8(mask)[:, :, None]
    return out
