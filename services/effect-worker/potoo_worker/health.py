"""Is this machine still good for the job? Pure, driven by an injected clock so it is testable."""

from collections import deque
from dataclasses import dataclass

# How long something has to be bad: a hiccup must not move the job, moving costs a second or more.
WATCH_S = 4.0
# Below this many pictures a second the person's own camera or network is the reason, and another machine
# would do no better.
ENOUGH_INPUT_FPS = 8.0
SLOW_RENEW_S = 1.5


class Weak(Exception):
    """This machine should hand the job to another one."""


class Health:
    """Watches one job. Counts pictures in and out, and what LiveKit says of our own connection."""

    def __init__(self, fps: int):
        self._fps = fps
        self._got: deque[float] = deque()
        self._sent: deque[float] = deque()
        self._first: float | None = None
        self._poor_since: float | None = None

    def got(self, now: float) -> None:
        if self._first is None:
            self._first = now
        self._got.append(now)

    def sent(self, now: float) -> None:
        self._sent.append(now)

    def connection(self, now: float, poor: bool) -> None:
        if not poor:
            self._poor_since = None
        elif self._poor_since is None:
            self._poor_since = now

    def weak(self, now: float) -> str | None:
        if self._poor_since is not None and now - self._poor_since >= WATCH_S:
            return "poor connection"
        for times in (self._got, self._sent):
            while times and times[0] < now - WATCH_S:
                times.popleft()
        # The first pictures include starting the model.
        if self._first is None or now - self._first < 2 * WATCH_S:
            return None
        wanted = min(len(self._got) / WATCH_S, self._fps)
        if wanted >= ENOUGH_INPUT_FPS and len(self._sent) / WATCH_S < wanted / 2:
            return "too slow"
        return None


class Renewals:
    """Two slow or failed renewals in a row: the lease still holds, but the network is not fit for video."""

    def __init__(self) -> None:
        self._bad = 0

    def done(self, seconds: float, ok: bool) -> bool:
        """True when the machine should give up."""
        self._bad = self._bad + 1 if not ok or seconds >= SLOW_RENEW_S else 0
        return self._bad >= 2


REST_S = 30.0
MAX_REST_S = 240.0


@dataclass
class Rest:
    """After giving a job up the machine takes none for a while, or it would take the same one back."""

    until: float = float("-inf")
    length: float = 0.0

    def start(self, now: float) -> None:
        if now < self.until:
            return  # several jobs giving up together count once
        recent = now - self.until < MAX_REST_S
        self.length = min(self.length * 2, MAX_REST_S) if recent else REST_S
        self.until = now + self.length

    def resting(self, now: float) -> bool:
        return now < self.until


def wait_after(running: int, retry_after: float) -> float:
    """Machines that already have work ask later, so that a free one gets the next job."""
    return retry_after + running * 1.0
