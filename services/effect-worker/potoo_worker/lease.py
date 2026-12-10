"""Pure lease bookkeeping, driven by an injected clock so it is testable."""

from dataclasses import dataclass


@dataclass
class Lease:
    seconds: float
    renew_every: float
    last_ok: float

    @classmethod
    def start(cls, now: float, seconds: float = 5.0, renew_every: float = 2.0) -> "Lease":
        return cls(seconds=seconds, renew_every=renew_every, last_ok=now)

    def renewed(self, now: float) -> None:
        self.last_ok = now

    def due(self, now: float) -> bool:
        return now - self.last_ok >= self.renew_every

    def expired(self, now: float) -> bool:
        """True once the server could have given the job to someone else."""
        return now - self.last_ok >= self.seconds
