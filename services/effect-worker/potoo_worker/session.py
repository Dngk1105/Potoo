"""One job: join the room, listen to one person's camera, publish processed:{userId}."""

import asyncio
import time

import numpy as np
from livekit import rtc

from .compose import OUT_H, OUT_W, compose, mask_to_u8
from .health import Health, Weak
from .segmenter import Segmenter


# Picture and mask, each 640x360: about what LiveKit's own preset gives two such pictures. Everyone in the
# room downloads this once per person, so it is most of the room's traffic.
MAX_BITRATE = 800_000


def ask_middle_layer(pub: rtc.RemoteTrackPublication | None) -> None:
    """360p is all we use. Asking for more makes the person's phone encode and send 1280x960 only for us."""
    if pub is None:
        return
    try:
        pub.set_video_quality(rtc.VideoQuality.VIDEO_QUALITY_MEDIUM)
    except ValueError:
        pass  # published in one size only


async def run_room(job: dict, model_path: str, fps: int, stop: asyncio.Event, stats: dict | None = None) -> None:
    """Run until `stop` is set or the room drops us. Frames are processed latest-first (stale ones dropped).

    Raises Weak when this machine cannot keep up or its connection is poor."""
    user_id = job["userId"]
    room = rtc.Room()
    latest: dict = {"frame": None, "event": asyncio.Event()}
    tasks: list[asyncio.Task] = []
    connecting: asyncio.Future | None = None
    seg: Segmenter | None = None
    pending: asyncio.Future | None = None
    health = Health(fps)

    async def read(track: rtc.Track) -> None:
        async for ev in rtc.VideoStream(track, format=rtc.VideoBufferType.RGB24, capacity=1):
            f = ev.frame
            arr = np.frombuffer(f.data, dtype=np.uint8).reshape(f.height, f.width, 3).copy()
            health.got(time.monotonic())
            latest["frame"] = arr
            latest["event"].set()

    def maybe_subscribe(pub: rtc.RemoteTrackPublication, p: rtc.RemoteParticipant) -> None:
        if p.identity == user_id and pub.kind == rtc.TrackKind.KIND_VIDEO and pub.source == rtc.TrackSource.SOURCE_CAMERA:
            pub.set_subscribed(True)

    @room.on("track_published")
    def _pub(pub, p):
        maybe_subscribe(pub, p)

    @room.on("track_subscribed")
    def _sub(track, pub, p):
        if p.identity == user_id and track.kind == rtc.TrackKind.KIND_VIDEO:
            ask_middle_layer(pub)
            tasks.append(asyncio.create_task(read(track)))

    @room.on("connection_quality_changed")
    def _quality(p, quality):
        # Only our own: when the person's connection is poor, no other machine gets a better picture.
        if p.identity != user_id and p.identity == room.local_participant.identity:
            poor = quality in (rtc.ConnectionQuality.QUALITY_POOR, rtc.ConnectionQuality.QUALITY_LOST)
            health.connection(time.monotonic(), poor)

    @room.on("disconnected")
    def _disc(*_):
        stop.set()

    try:
        connecting = asyncio.ensure_future(
            room.connect(job["livekitUrl"], job["token"], rtc.RoomOptions(auto_subscribe=False))
        )
        await asyncio.shield(connecting)
        for p in room.remote_participants.values():
            for pub in p.track_publications.values():
                maybe_subscribe(pub, p)

        source = rtc.VideoSource(OUT_W, OUT_H)
        track = rtc.LocalVideoTrack.create_video_track(f"processed:{user_id}", source)
        await room.local_participant.publish_track(
            track,
            rtc.TrackPublishOptions(
                source=rtc.TrackSource.SOURCE_CAMERA,
                simulcast=False,
                video_encoding=rtc.VideoEncoding(max_bitrate=MAX_BITRATE, max_framerate=float(fps)),
            ),
        )
        seg = Segmenter(model_path)
        loop = asyncio.get_running_loop()
        interval = 1.0 / fps
        next_due = 0.0

        def work(rgb: np.ndarray) -> bytes:
            assert seg is not None
            t0 = time.perf_counter()
            pic, mask = seg.segment_frame(rgb)
            out = compose(pic, mask_to_u8(mask))
            if stats is not None:
                stats.setdefault("ms", []).append((time.perf_counter() - t0) * 1000)
            return out.tobytes()

        while not stop.is_set():
            if why := health.weak(time.monotonic()):
                raise Weak(why)
            try:
                await asyncio.wait_for(latest["event"].wait(), timeout=0.5)
            except TimeoutError:
                continue
            latest["event"].clear()
            now = loop.time()
            if now < next_due - interval * 0.3:
                continue  # input faster than target fps: drop, never delay
            next_due = max(next_due + interval, now)
            pending = loop.run_in_executor(None, work, latest["frame"])
            data = await asyncio.shield(pending)
            pending = None
            source.capture_frame(rtc.VideoFrame(OUT_W, OUT_H, rtc.VideoBufferType.RGB24, data))
            health.sent(time.monotonic())
    finally:
        for t in tasks:
            t.cancel()
        if pending is not None and not pending.done():
            # Wait for the executor thread to finish before closing MediaPipe (G24).
            await asyncio.gather(pending, return_exceptions=True)
        if seg is not None:
            seg.close()
        if connecting is not None:
            # Cancelled while connecting: let it finish, or the half-open connection stays in the room (G26).
            [result] = await asyncio.gather(connecting, return_exceptions=True)
            if not isinstance(result, BaseException):
                await room.disconnect()
