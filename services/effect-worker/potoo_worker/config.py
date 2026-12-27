import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Config:
    potoo_url: str
    worker_key: str
    capacity: int | None  # None = measure at startup
    model_path: str
    fps: int

    @classmethod
    def from_env(cls) -> "Config":
        url = os.environ.get("POTOO_URL", "").rstrip("/")
        key = os.environ.get("WORKER_KEY", "")
        if not url or not key:
            raise SystemExit("Thiếu POTOO_URL hoặc WORKER_KEY")
        cap = os.environ.get("WORKER_CAPACITY", "").strip()
        return cls(
            potoo_url=url,
            worker_key=key,
            capacity=int(cap) if cap else None,
            model_path=os.environ.get("WORKER_MODEL", "models/selfie_segmenter.tflite"),
            fps=int(os.environ.get("WORKER_FPS", "15")),
        )
