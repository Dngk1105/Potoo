"""Watches processed:{user} tracks in a room and prints latency stats and gaps.

python tools/probe.py ROOM USER_ID[,USER_ID...] SECONDS [--save out.png]
Prints one JSON line per second: frames, p50/p95/max latency (ms), longest gap (ms).
"""

import asyncio
import json
import sys
import time

import cv2
import numpy as np
from livekit import rtc

import lk


RAW = "--raw" in sys.argv  # baseline: read the camera track itself, no worker


async def main() -> None:
    room_name, users, secs = sys.argv[1], sys.argv[2].split(","), float(sys.argv[3])
    save = sys.argv[sys.argv.index("--save") + 1] if "--save" in sys.argv else None
    room = rtc.Room()
    await room.connect(lk.URL, lk.token("probe", room_name, publish=False))
    log: list[tuple[float, str, int]] = []  # (wall, user, latency)

    async def read(track, uid):
        saved = False
        async for ev in rtc.VideoStream(track, format=rtc.VideoBufferType.RGB24):
            f = ev.frame
            a = np.frombuffer(f.data, np.uint8).reshape(f.height, f.width, 3)
            if f.height != (360 if RAW else 720):
                continue
            log.append((time.time(), uid, lk.latency_ms(lk.read_stamp(a))))
            if save and not saved and len(log) > 30:
                cv2.imwrite(save, cv2.cvtColor(a, cv2.COLOR_RGB2BGR))
                saved = True

    @room.on("track_subscribed")
    def _s(track, pub, p):
        if RAW and p.identity in users:
            asyncio.create_task(read(track, p.identity))
        elif not RAW and pub.name.startswith("processed:") and pub.name[10:] in users:
            asyncio.create_task(read(track, pub.name[10:]))

    end = time.time() + secs
    while time.time() < end:
        await asyncio.sleep(1)
        now = time.time()
        recent = [x for x in log if now - x[0] < 1.0]
        lat = sorted(x[2] for x in recent)
        gap = 0.0
        ts = [x[0] for x in log[-200:]]
        if len(ts) > 1:
            gap = max(b - a for a, b in zip(ts, ts[1:])) * 1000
        print(
            json.dumps(
                {
                    "t": round(now, 2),
                    "users": sorted({x[1] for x in recent}),
                    "fps": len(recent),
                    "p50": lat[len(lat) // 2] if lat else None,
                    "p95": lat[int(len(lat) * 0.95)] if lat else None,
                    "max": lat[-1] if lat else None,
                }
            ),
            flush=True,
        )
    json.dump([[round(a, 3), u, l] for a, u, l in log], open("probe-log.json", "w"))
    await room.disconnect()


asyncio.run(main())
