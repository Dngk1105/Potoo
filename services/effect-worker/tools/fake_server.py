"""Fake Potoo server implementing worker-protocol.md, for D2/D4 measurements.

python tools/fake_server.py ROOM USER_ID[,USER_ID...] [port]
One job per user; a job is held by whoever claimed it until its lease (5 s) runs out.
"""

import sys
import time

from aiohttp import web

import lk

LEASE = 5.0
room_name = sys.argv[1]
users = sys.argv[2].split(",")
jobs = {f"job-{u}": {"user": u, "owner": None, "expires": 0.0} for u in users}
log: list[str] = []


def who(req: web.Request) -> str:
    return req.headers["Authorization"].removeprefix("Bearer ")


def note(msg: str) -> None:
    line = f"{time.time():.3f} {msg}"
    log.append(line)
    print(line, flush=True)


async def claim(req: web.Request) -> web.Response:
    me, now = who(req), time.time()
    for jid, j in jobs.items():
        if j["owner"] is None or j["expires"] < now:
            j.update(owner=me, expires=now + LEASE)
            note(f"claim {jid} by {me}")
            job = {
                "id": jid,
                "roomId": room_name,
                "userId": j["user"],
                "livekitUrl": lk.URL,
                "token": lk.token(f"worker:{jid}", room_name),
                "leaseSeconds": LEASE,
                "accessories": [],
            }
            return web.json_response({"job": job})
    return web.Response(status=204, headers={"Retry-After": "1"})


async def renew(req: web.Request) -> web.Response:
    j = jobs.get(req.match_info["id"])
    if not j or j["owner"] != who(req) or j["expires"] < time.time():
        return web.Response(status=410)
    j["expires"] = time.time() + LEASE
    return web.json_response({"leaseExpiresAt": j["expires"]})


async def release(req: web.Request) -> web.Response:
    j = jobs.get(req.match_info["id"])
    if j and j["owner"] == who(req):
        j["owner"] = None
        note(f"release {req.match_info['id']} by {who(req)}")
    return web.Response(status=204)


app = web.Application()
app.add_routes(
    [web.post("/api/worker/claim", claim), web.post("/api/worker/jobs/{id}/renew", renew), web.post("/api/worker/jobs/{id}/release", release)]
)
web.run_app(app, host="127.0.0.1", port=int(sys.argv[3]) if len(sys.argv) > 3 else 8787, print=None)
