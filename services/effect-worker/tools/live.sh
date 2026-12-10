#!/bin/bash
# Live D3: N fake senders + 1 worker (capacity N) + probe. Run from services/effect-worker.  tools/live.sh N FPS
N=$1; FPS=$2; PY=${PY:-C:/Users/PC/potoo-effect-venv/Scripts/python}; U=$(seq -s, -f "u%g" 1 $N)
($PY tools/fake_server.py live $U 8787 > out/server.log 2>&1 &); sleep 1
for u in ${U//,/ }; do (cd tools && ../$PY sender.py live $u $FPS 120 > /dev/null 2>&1 &); done; sleep 4
(POTOO_URL=http://127.0.0.1:8787 WORKER_KEY=w1 WORKER_CAPACITY=$N WORKER_FPS=$FPS $PY -m potoo_worker.main > out/w1.log 2>&1 &); sleep 20
(cd tools; ../$PY cpu.py potoo_worker.main 10 > ../out/cpu.txt & ../$PY probe.py live $U 12 2>&1 | grep '^{' | tail -3; cat ../out/cpu.txt)
powershell -File tools/stop_all.ps1; sleep 8
