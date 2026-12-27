"""D3: N paced streams (segment+compose, no network) in threads. Prints achieved fps per stream.

python tools/bench.py FPS N[,N...] [seconds]   (run from services/effect-worker)
"""

import sys
import threading
import time

import numpy as np
import psutil

sys.path.insert(0, ".")
from potoo_worker.compose import compose, mask_to_u8  # noqa: E402
from potoo_worker.segmenter import Segmenter  # noqa: E402

fps, counts = int(sys.argv[1]), [int(x) for x in sys.argv[2].split(",")]
secs = float(sys.argv[3]) if len(sys.argv) > 3 else 8
rgb = np.random.default_rng(0).integers(0, 255, (360, 640, 3), dtype=np.uint8)


def stream(done: list, stop: float) -> None:
    seg = Segmenter("models/selfie_segmenter.tflite")
    interval, nxt, n, lat = 1 / fps, time.perf_counter(), 0, []
    while time.perf_counter() < stop:
        t0 = time.perf_counter()
        compose(rgb, mask_to_u8(seg.mask(rgb))).tobytes()
        lat.append(time.perf_counter() - t0)
        n += 1
        nxt += interval
        sleep = nxt - time.perf_counter()
        if sleep > 0:
            time.sleep(sleep)
        else:
            nxt = time.perf_counter()  # behind: drop
    done.append((n / (secs + 1.5), sum(lat) / len(lat) * 1000))
    seg.close()


for n in counts:
    done: list = []
    psutil.cpu_percent(None)
    stop = time.perf_counter() + secs + 1.5
    ts = [threading.Thread(target=stream, args=(done, stop)) for _ in range(n)]
    [t.start() for t in ts]
    [t.join() for t in ts]
    cpu = psutil.cpu_percent(None)
    f = [d[0] for d in done]
    print(f"fps={fps} N={n} min_fps={min(f):.1f} mean_fps={sum(f)/len(f):.1f} ms/frame={sum(d[1] for d in done)/len(done):.1f} cpu_machine={cpu:.0f}%", flush=True)
