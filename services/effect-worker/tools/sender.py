"""Fake participant: publishes a synthetic 'person' camera with a time stamp in every frame.

python tools/sender.py ROOM USER_ID [fps] [seconds]
"""

import asyncio
import sys

import cv2
import numpy as np
from livekit import rtc

import lk


def make_frame(t: float) -> np.ndarray:
    f = np.zeros((360, 640, 3), np.uint8)
    f[:] = (60, 90, 120)
    cv2.rectangle(f, (0, 250), (640, 360), (40, 70, 40), -1)
    cx = int(320 + 120 * np.sin(t))
    cv2.ellipse(f, (cx, 330), (110, 150), 0, 180, 360, (200, 60, 60), -1)  # shoulders
    cv2.circle(f, (cx, 160), 62, (225, 185, 160), -1)  # head
    cv2.circle(f, (cx - 22, 148), 7, (30, 30, 30), -1)
    cv2.circle(f, (cx + 22, 148), 7, (30, 30, 30), -1)
    cv2.ellipse(f, (cx, 180), (24, 12), 0, 0, 180, (120, 40, 40), 3)
    return f


async def main() -> None:
    room_name, user = sys.argv[1], sys.argv[2]
    fps = float(sys.argv[3]) if len(sys.argv) > 3 else 15
    secs = float(sys.argv[4]) if len(sys.argv) > 4 else 3600
    room = rtc.Room()
    await room.connect(lk.URL, lk.token(user, room_name))
    src = rtc.VideoSource(640, 360)
    tr = rtc.LocalVideoTrack.create_video_track("camera", src)
    await room.local_participant.publish_track(tr, rtc.TrackPublishOptions(source=rtc.TrackSource.SOURCE_CAMERA, simulcast=False))
    t0 = asyncio.get_event_loop().time()
    n = 0
    while (now := asyncio.get_event_loop().time()) - t0 < secs:
        f = make_frame(now - t0)
        lk.stamp(f)
        src.capture_frame(rtc.VideoFrame(640, 360, rtc.VideoBufferType.RGB24, f.tobytes()))
        n += 1
        await asyncio.sleep(max(0, t0 + n / fps - asyncio.get_event_loop().time()))
    await room.disconnect()


asyncio.run(main())
