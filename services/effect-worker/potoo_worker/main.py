"""Entry point: claim jobs, keep leases alive, stop when authority is lost."""

import asyncio
import logging
import time

import aiohttp

from .client import Gone, ServerClient, Unauthorized
from .config import Config
from .lease import Lease
from .session import run_room

log = logging.getLogger("potoo_worker")


async def run_job(cfg: Config, client: ServerClient, job: dict, fatal: asyncio.Event) -> None:
    """Run one job; lease dies -> room is left. Never raises."""
    jid = job["id"]
    stop = asyncio.Event()
    lease = Lease.start(time.monotonic(), job.get("leaseSeconds", 5))
    room_task = asyncio.create_task(run_room(job, cfg.model_path, cfg.fps, stop))
    reason = "done"
    try:
        while not stop.is_set() and not room_task.done():
            await asyncio.sleep(0.5)
            now = time.monotonic()
            if lease.expired(now):
                reason = "lease-expired"
                log.warning("job %s: no contact with server, stopping", jid)
                break
            if lease.due(now):
                started = time.monotonic()
                try:
                    await client.renew(jid)
                    lease.renewed(started)
                except Gone:
                    reason = "gone"
                    break
                except Unauthorized:
                    reason = "unauthorized"
                    fatal.set()
                    break
                except (aiohttp.ClientError, TimeoutError, RuntimeError):
                    pass  # keep trying until lease expires
        if room_task.done() and room_task.exception():
            reason = f"room-error: {room_task.exception()}"
    finally:
        stop.set()
        if not room_task.done():
            try:
                await asyncio.wait_for(asyncio.shield(room_task), timeout=1.0)
            except (TimeoutError, BaseException):
                room_task.cancel()
        await asyncio.gather(room_task, return_exceptions=True)
        if reason != "gone":
            await client.release(jid, reason)
        log.info("job %s ended: %s", jid, reason)


async def main_async(cfg: Config) -> None:
    from .benchmark import measure_capacity

    capacity = cfg.capacity or await asyncio.get_running_loop().run_in_executor(
        None, measure_capacity, cfg.model_path, cfg.fps
    )
    log.info("capacity = %d", capacity)
    client = ServerClient(cfg.potoo_url, cfg.worker_key)
    fatal = asyncio.Event()
    running: dict[str, asyncio.Task] = {}
    try:
        while not fatal.is_set():
            for jid in [j for j, t in running.items() if t.done()]:
                del running[jid]
            wait = 2.0
            if len(running) < capacity:
                try:
                    c = await client.claim(capacity, list(running))
                    if c.job:
                        running[c.job["id"]] = asyncio.create_task(run_job(cfg, client, c.job, fatal))
                        wait = 0.0
                    else:
                        wait = c.retry_after
                except Unauthorized:
                    log.error("key revoked or worker too old")
                    break
                except (aiohttp.ClientError, TimeoutError, RuntimeError) as e:
                    log.warning("claim failed: %s", e)
                    wait = 5.0
            await asyncio.sleep(wait)
    finally:
        for t in running.values():
            t.cancel()
        await asyncio.gather(*running.values(), return_exceptions=True)
        await client.close()


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s")
    try:
        asyncio.run(main_async(Config.from_env()))
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
