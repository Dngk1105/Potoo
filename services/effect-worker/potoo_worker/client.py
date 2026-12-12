"""HTTP side of worker-protocol.md. Only calls out; never opens a port."""

from dataclasses import dataclass

import aiohttp

from . import WORKER_VERSION


class Gone(Exception):
    """410: job was taken back or switched off."""


class Unauthorized(Exception):
    """401/426: key revoked or worker too old. Must stop."""


@dataclass
class Claim:
    job: dict | None
    retry_after: float


class ServerClient:
    def __init__(self, base_url: str, key: str, session: aiohttp.ClientSession | None = None):
        self._base = base_url
        self._headers = {"Authorization": f"Bearer {key}"}
        self._session = session or aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=4))

    async def close(self) -> None:
        await self._session.close()

    async def claim(self, capacity: int, running: list[str]) -> Claim:
        body = {"version": WORKER_VERSION, "capacity": capacity, "running": running}
        async with self._session.post(f"{self._base}/api/worker/claim", json=body, headers=self._headers) as r:
            if r.status in (401, 426):
                raise Unauthorized(r.status)
            if r.status == 200:
                return Claim((await r.json())["job"], 0)
            if r.status == 204:
                return Claim(None, float(r.headers.get("Retry-After", "10")))
            raise RuntimeError(f"claim: HTTP {r.status}")

    async def renew(self, job_id: str) -> None:
        async with self._session.post(f"{self._base}/api/worker/jobs/{job_id}/renew", json={}, headers=self._headers) as r:
            if r.status == 410:
                raise Gone(job_id)
            if r.status in (401, 426):
                raise Unauthorized(r.status)
            if r.status != 200:
                raise RuntimeError(f"renew: HTTP {r.status}")

    async def release(self, job_id: str, reason: str) -> None:
        try:
            async with self._session.post(
                f"{self._base}/api/worker/jobs/{job_id}/release", json={"reason": reason}, headers=self._headers
            ):
                pass
        except (aiohttp.ClientError, TimeoutError):
            pass  # best effort: lease runs out by itself
