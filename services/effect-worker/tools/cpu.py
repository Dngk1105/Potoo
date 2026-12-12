"""Sample CPU% (of whole machine) and GPU% for processes whose command line contains a marker.

python tools/cpu.py MARKER SECONDS
"""

import subprocess
import sys
import time

import psutil

marker, secs = sys.argv[1], float(sys.argv[2])
procs = [p for p in psutil.process_iter(["cmdline"]) if marker in " ".join(p.info["cmdline"] or [])]
for p in procs:
    p.cpu_percent(None)
time.sleep(secs)
tot = sum(p.cpu_percent(None) for p in procs if p.is_running()) / psutil.cpu_count()
gpu = subprocess.run(
    ["nvidia-smi", "--query-gpu=utilization.gpu", "--format=csv,noheader,nounits"], capture_output=True, text=True
).stdout.strip()
print(f"procs={len(procs)} cpu_of_machine={tot:.1f}% cores={psutil.cpu_count()} gpu_now={gpu}%")
