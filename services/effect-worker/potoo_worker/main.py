"""Entry point: claim jobs, keep leases alive, stop when authority is lost."""

import asyncio
import logging
import time

import aiohttp

from .client import Gone, ServerClient, Unauthorized
from .config import Config
from .health import Renewals, Rest, Weak, wait_after
from .lease import Lease
from .session import run_room

log = logging.getLogger("potoo_worker")


async def run_job(
    cfg: Config, client: ServerClient, job: dict, fatal: asyncio.Event, rest: Rest | None = None
) -> None:
    """Run one job; lease dies -> room is left. Never raises."""
    jid = job["id"]
    stop = asyncio.Event()
    lease = Lease.start(time.monotonic(), job.get("leaseSeconds", 5))
    room_task = asyncio.create_task(run_room(job, cfg.model_path, cfg.fps, stop))
    reason = "done"
    renewals = Renewals()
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
                ok = False
                try:
                    await client.renew(jid)
                    lease.renewed(started)
                    ok = True
                except Gone:
                    reason = "gone"
                    break
                except Unauthorized:
                    reason = "unauthorized"
                    fatal.set()
                    break
                except (aiohttp.ClientError, TimeoutError, RuntimeError):
                    pass  # keep trying until lease expires
                if renewals.done(time.monotonic() - started, ok):
                    raise Weak("slow network")
        if room_task.done() and room_task.exception():
            raise room_task.exception()
    except Weak as why:
        reason = f"weak: {why}"
        if rest is not None:
            rest.start(time.monotonic())
    except Exception as error:
        reason = f"room-error: {error}"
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


async def main_async(cfg: Config) -> bool:
    """Until cancelled. True when the server refuses this machine: asking again is no use."""
    from .benchmark import measure_capacity

    capacity = cfg.capacity or await asyncio.get_running_loop().run_in_executor(
        None, measure_capacity, cfg.model_path, cfg.fps
    )
    log.info("capacity = %d", capacity)
    client = ServerClient(cfg.potoo_url, cfg.worker_key)
    fatal = asyncio.Event()
    running: dict[str, asyncio.Task] = {}
    rest = Rest()
    try:
        while not fatal.is_set():
            for jid in [j for j, t in running.items() if t.done()]:
                del running[jid]
            wait = 2.0
            resting = rest.resting(time.monotonic())
            if resting or len(running) < capacity:
                try:
                    # Resting: 0 takes nothing, and still shows on /cluster that the machine is there.
                    c = await client.claim(0 if resting else capacity, list(running))
                    if c.job and rest.resting(time.monotonic()):
                        # Asked before the rest began: the very job this machine just gave up, most likely.
                        await client.release(c.job["id"], "weak")
                    elif c.job:
                        running[c.job["id"]] = asyncio.create_task(run_job(cfg, client, c.job, fatal, rest))
                        log.info("job %s started, serving %d of %d", c.job["id"], len(running), capacity)
                        wait = wait_after(len(running), 0.0)
                    else:
                        wait = wait_after(len(running), c.retry_after)
                except Unauthorized:
                    log.error("key revoked or worker too old")
                    fatal.set()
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
    return fatal.is_set()


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s")
    try:
        if asyncio.run(main_async(Config.from_env())):
            raise SystemExit(2)
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
