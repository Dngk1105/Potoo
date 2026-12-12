import asyncio
import threading
import time

import numpy as np
import pytest

from potoo_worker.benchmark import capacity_from_ms
from potoo_worker.compose import HALF_H, OUT_W, compose, letterbox_frame, mask_to_u8
from potoo_worker.lease import Lease


def test_compose_layout():
    rgb = np.full((360, 640, 3), 7, np.uint8)
    mask = np.zeros((360, 640), np.float32)
    mask[:, :320] = 1.0
    out = compose(rgb, mask)
    assert out.shape == (720, 640, 3)
    assert (out[:360] == 7).all()
    assert (out[360:, :320] == 255).all() and (out[360:, 320:] == 0).all()


def test_compose_rejects_wrong_size():
    with pytest.raises(ValueError):
        compose(np.zeros((100, 100, 3), np.uint8), np.zeros((360, 640)))


def test_mask_clip():
    m = mask_to_u8(np.array([-1.0, 0.5, 2.0], np.float32))
    assert m.tolist() == [0, 128, 255]


def test_lease_renew_and_expire():
    lease = Lease.start(100.0, seconds=5, renew_every=2)
    assert not lease.due(101.9) and lease.due(102.0)
    assert not lease.expired(104.9) and lease.expired(105.0)
    lease.renewed(104.0)
    assert not lease.expired(108.9) and lease.expired(109.0)


def test_capacity_between_one_and_four():
    assert capacity_from_ms(500, 24) == 1
    assert capacity_from_ms(5, 15, cores=8) == 4


def test_letterbox_portrait_keeps_aspect_and_black_borders():
    # Portrait 9:16 input (720x1280) must be pillarboxed into 640x360, not stretched.
    portrait = np.full((1280, 720, 3), 200, np.uint8)
    canvas, (x0, y0, nw, nh) = letterbox_frame(portrait)
    assert canvas.shape == (HALF_H, OUT_W, 3)
    assert nh == HALF_H and y0 == 0
    assert abs(nw / nh - 720 / 1280) < 0.01
    assert x0 > 0
    assert (canvas[:, :x0] == 0).all()
    assert (canvas[:, x0 + nw :] == 0).all()
    assert (canvas[:, x0 : x0 + nw] == 200).all()


def test_run_room_disconnects_when_publish_fails(monkeypatch):
    from potoo_worker import session as sess

    disconnected = []

    class FakeLocal:
        async def publish_track(self, *_a, **_kw):
            raise RuntimeError("publish boom")

    class FakeRoom:
        remote_participants = {}
        local_participant = FakeLocal()

        def on(self, _ev):
            return lambda fn: fn

        async def connect(self, *_a, **_kw):
            pass

        async def disconnect(self):
            disconnected.append(True)

    monkeypatch.setattr(sess.rtc, "Room", FakeRoom)
    monkeypatch.setattr(sess.rtc, "VideoSource", lambda *_a: object())
    monkeypatch.setattr(sess.rtc.LocalVideoTrack, "create_video_track", lambda *_a: object())

    job = {"id": "j1", "userId": "u1", "livekitUrl": "ws://x", "token": "t"}
    with pytest.raises(RuntimeError, match="publish boom"):
        asyncio.run(sess.run_room(job, "unused.tflite", 15, asyncio.Event()))
    assert disconnected == [True]


def test_run_room_leaves_when_cancelled_while_connecting(monkeypatch):
    from potoo_worker import session as sess

    events = []

    class FakeRoom:
        def on(self, _ev):
            return lambda fn: fn

        async def connect(self, *_a, **_kw):
            await asyncio.sleep(0.1)
            events.append("connected")

        async def disconnect(self):
            events.append("disconnected")

    monkeypatch.setattr(sess.rtc, "Room", FakeRoom)

    async def scenario():
        job = {"id": "j1", "userId": "u1", "livekitUrl": "ws://x", "token": "t"}
        task = asyncio.create_task(sess.run_room(job, "m", 15, asyncio.Event()))
        await asyncio.sleep(0.02)
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task

    asyncio.run(scenario())
    assert events == ["connected", "disconnected"]


def test_run_room_waits_for_executor_before_closing_segmenter(monkeypatch):
    from potoo_worker import session as sess

    events = []
    started = threading.Event()
    finish = threading.Event()

    class FakeSeg:
        def __init__(self, _path):
            pass

        def segment_frame(self, rgb):
            started.set()
            finish.wait(timeout=2.0)
            events.append("mask-done")
            return np.zeros((HALF_H, OUT_W, 3), np.uint8), np.zeros((HALF_H, OUT_W), np.float32)

        def close(self):
            events.append("seg-closed")

    class FakeLocal:
        async def publish_track(self, *_a, **_kw):
            pass

    class FakeRoom:
        remote_participants = {}
        local_participant = FakeLocal()

        def __init__(self):
            self._handlers = {}

        def on(self, ev):
            def reg(fn):
                self._handlers[ev] = fn
                return fn

            return reg

        async def connect(self, *_a, **_kw):
            pass

        async def disconnect(self):
            events.append("disconnected")

    class FakeFrame:
        width = 640
        height = 360
        data = bytes(640 * 360 * 3)

    class FakeEv:
        frame = FakeFrame()

    class FakeStream:
        def __init__(self, *_a, **_kw):
            self._sent = False

        def __aiter__(self):
            return self

        async def __anext__(self):
            if self._sent:
                await asyncio.sleep(10)
            self._sent = True
            return FakeEv()

    monkeypatch.setattr(sess, "Segmenter", FakeSeg)
    monkeypatch.setattr(sess.rtc, "Room", FakeRoom)
    monkeypatch.setattr(sess.rtc, "VideoSource", lambda *_a: type("S", (), {"capture_frame": lambda *_: None})())
    monkeypatch.setattr(sess.rtc.LocalVideoTrack, "create_video_track", lambda *_a: object())
    monkeypatch.setattr(sess.rtc, "VideoStream", FakeStream)

    async def scenario():
        room_ref = []
        orig = FakeRoom.__init__

        def capture_init(self):
            orig(self)
            room_ref.append(self)

        monkeypatch.setattr(FakeRoom, "__init__", capture_init)
        stop = asyncio.Event()
        job = {"id": "j1", "userId": "u1", "livekitUrl": "ws://x", "token": "t"}
        task = asyncio.create_task(sess.run_room(job, "m", 15, stop))
        await asyncio.sleep(0.05)
        fake_track = type("T", (), {"kind": sess.rtc.TrackKind.KIND_VIDEO})()
        fake_p = type("P", (), {"identity": "u1"})()
        room_ref[0]._handlers["track_subscribed"](fake_track, None, fake_p)
        assert await asyncio.to_thread(started.wait, 2.0)
        task.cancel()
        await asyncio.sleep(0.05)
        finish.set()
        with pytest.raises(asyncio.CancelledError):
            await task

    asyncio.run(scenario())
    assert events.index("mask-done") < events.index("seg-closed")


def test_run_job_anchors_lease_to_renew_start(monkeypatch):
    from potoo_worker import main as m

    clock = [100.0]
    renewed_at = []
    orig_renewed = m.Lease.renewed

    def spy_renewed(self, now: float):
        renewed_at.append(now)
        orig_renewed(self, now)

    monkeypatch.setattr(m.time, "monotonic", lambda: clock[0])
    monkeypatch.setattr(m.Lease, "renewed", spy_renewed)

    async def fake_sleep(_s):
        clock[0] += 2.0

    monkeypatch.setattr(m.asyncio, "sleep", fake_sleep)

    async def fake_run_room(_job, _model, _fps, stop):
        await stop.wait()

    monkeypatch.setattr(m, "run_room", fake_run_room)

    class FakeClient:
        calls = 0

        async def renew(self, _jid):
            self.calls += 1
            if self.calls == 1:
                clock[0] += 3.5  # slow network
                return
            raise m.Gone()

        async def release(self, _jid, _reason):
            pass

    cfg = m.Config(potoo_url="http://x", worker_key="k", capacity=1, model_path="m", fps=15)
    asyncio.run(m.run_job(cfg, FakeClient(), {"id": "j1", "leaseSeconds": 5}, asyncio.Event()))
    # Renew started at 102.0 and finished at 105.5; lease must be anchored to 102.0, not 105.5.
    assert renewed_at == [102.0]
