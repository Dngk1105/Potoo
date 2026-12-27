"""Several machines and one server in memory that follows the same rules as k408_worker_claim."""

import asyncio
import time
from types import SimpleNamespace

import aiohttp

from potoo_worker import main as m
from potoo_worker.client import Claim, Gone

SPEED = 20  # the test's clock runs this much faster
real_sleep, real_clock = asyncio.sleep, time.monotonic


class Server:
    def __init__(self, jobs):
        self.owner = {job: None for job in jobs}
        self.until = {job: 0.0 for job in jobs}
        self.offline, self.slow = set(), set()
        self.moves = []

    def held_by(self, name):
        return [j for j, who in self.owner.items() if who == name and self.until[j] > m.time.monotonic()]


class Client:
    def __init__(self, server, name):
        self.server, self.name = server, name

    async def _call(self):
        await asyncio.sleep(2.0 if self.name in self.server.slow else 0.05)
        if self.name in self.server.offline:
            raise aiohttp.ClientConnectionError()

    async def claim(self, capacity, _running):
        await self._call()
        s, now = self.server, m.time.monotonic()
        if len(s.held_by(self.name)) < capacity:
            for job in s.owner:
                if s.owner[job] is None or s.until[job] <= now:
                    s.owner[job], s.until[job] = self.name, now + 5
                    s.moves.append((job, self.name, now))
                    return Claim({"id": job, "leaseSeconds": 5}, 0)
        return Claim(None, 1.0)

    async def renew(self, job):
        await self._call()
        if self.server.owner[job] != self.name:
            raise Gone(job)
        self.server.until[job] = m.time.monotonic() + 5

    async def release(self, job, _reason):
        if self.name not in self.server.offline and self.server.owner[job] == self.name:
            self.server.owner[job] = None

    async def close(self):
        pass


def cluster(monkeypatch, names, jobs, scenario):
    server = Server(jobs)
    clients = iter([Client(server, name) for name in names])
    # Only the worker's clock: asyncio reads time.monotonic too.
    monkeypatch.setattr(m, "time", SimpleNamespace(monotonic=lambda: real_clock() * SPEED))
    monkeypatch.setattr(m.asyncio, "sleep", lambda s: real_sleep(s / SPEED))
    monkeypatch.setattr(m, "ServerClient", lambda *_: next(clients))

    async def fake_room(_job, _model, _fps, stop):
        await stop.wait()

    monkeypatch.setattr(m, "run_room", fake_room)

    async def play():
        cfg = m.Config(potoo_url="http://x", worker_key="k", capacity=4, model_path="m", fps=15)
        machines = [asyncio.create_task(m.main_async(cfg)) for _ in names]
        await asyncio.sleep(8)
        await scenario(server)
        for machine in machines:
            machine.cancel()
        await asyncio.gather(*machines, return_exceptions=True)

    asyncio.run(play())


FIVE = ["dung", "phu", "my", "bao", "quan"]
FOUR = ["a", "b", "c", "d"]


def test_five_machines_share_four_people(monkeypatch):
    async def scenario(server):
        assert max(len(server.held_by(name)) for name in FIVE) == 1

    cluster(monkeypatch, FIVE, FOUR, scenario)


def test_one_machine_still_takes_everyone(monkeypatch):
    async def scenario(server):
        assert len(server.held_by("dung")) == 4

    cluster(monkeypatch, ["dung"], FOUR, scenario)


def test_a_dead_machine_is_replaced(monkeypatch):
    async def scenario(server):
        dead = server.owner["a"]
        died = m.time.monotonic()
        server.offline.add(dead)
        await asyncio.sleep(10)
        assert server.owner["a"] != dead and server.held_by(server.owner["a"])
        moved = [at for job, _, at in server.moves if job == "a"][-1] - died
        assert moved < 8

    cluster(monkeypatch, FIVE, FOUR, scenario)


def test_a_machine_on_a_weak_network_hands_over_and_stays_out(monkeypatch):
    async def scenario(server):
        weak = server.owner["a"]
        server.slow.add(weak)
        await asyncio.sleep(14)
        assert server.owner["a"] not in (weak, None)
        taken = sum(name != weak for _, name, _ in server.moves)
        await asyncio.sleep(10)
        # It asks again and again, but takes nothing back while it rests.
        assert not server.held_by(weak)
        assert sum(name != weak for _, name, _ in server.moves) == taken

    cluster(monkeypatch, FIVE, FOUR, scenario)


def test_losing_four_of_five_leaves_everyone_served(monkeypatch):
    async def scenario(server):
        server.offline.update(FIVE[1:])
        await asyncio.sleep(20)
        assert len(server.held_by("dung")) == 4

    cluster(monkeypatch, FIVE, FOUR, scenario)
