#!/usr/bin/env python3
"""Seed the GBP batch-2 drive: Local SEO site whose heatmap points carry `top`
(the drilldown), a baseline where every point is outside the top 20, and an
optional single-run mode for the "Next check on" note. Emulator only.

    python gbp-batch2.py          # two runs: baseline (all 20+), latest (with top), 10 days old
    python gbp-batch2.py single   # only the baseline, 2 days old
"""

import os
import runpy
import sys
from datetime import datetime, timedelta, timezone

os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:8080"
os.environ["GOOGLE_CLOUD_PROJECT"] = "ai-templates"

from google.cloud import firestore  # noqa: E402  must import after the emulator env is set

HERE = os.path.dirname(os.path.abspath(__file__))
mode = sys.argv[1] if len(sys.argv) > 1 else "two"
runpy.run_path(os.path.join(HERE, "local-seo-redesign.py"), run_name="__main__")

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

BOT = "zz-verify-gbp-bot"
runs = db.collection(f"bots/{BOT}/analyticsLocal")
now = datetime.now(timezone.utc)

first = runs.document("zz-verify-heatmap-first")
points = first.get().to_dict()["heatmap_data"]
first.update({
    "heatmap_data": [{**p, "rank": 21, "found": False} for p in points],
    "createdAt": now - timedelta(days=2 if mode == "single" else 40),
})

latest = runs.document("zz-verify-heatmap-latest")
if mode == "single":
    latest.delete()
else:
    top = [
        {"place_id": "c1", "title": "Summit Roofing Co", "rank": 1, "rating": 4.9, "reviews": 212},
        {"place_id": "c2", "title": "Wasatch Roof Pros", "rank": 2, "rating": 4.8, "reviews": 96},
        {"place_id": "verify-place-1", "title": "ZZ Verify Roofing", "rank": 3, "rating": 4.5, "reviews": 2},
        {"place_id": "c3", "title": "Jordan Valley Roofing", "rank": 4, "rating": 4.7, "reviews": 61},
        {"place_id": "c4", "title": "Peak Exteriors", "rank": 5, "rating": 4.6, "reviews": 18},
    ]
    data = latest.get().to_dict()["heatmap_data"]
    latest.update({"heatmap_data": [{**p, "top": top} for p in data]})
print(f"[seed] gbp-batch2 mode={mode}")
