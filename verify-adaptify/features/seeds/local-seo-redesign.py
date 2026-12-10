#!/usr/bin/env python3
"""Seed the Local SEO page: the GBP auto-post site plus two heatmap runs with
competitors. Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\local-seo-redesign.py

Runs seeds/gbp-auto-post.py first (bot zz-verify-gbp-bot: connected profile,
auto-post on, kw-1 posted, kw-2 failed), then sets localDetails to the
profile's place and writes a first and a latest heatmap run. The latest run
carries `competitors` as the backend now stores them.
"""

import os
import runpy
import sys
from datetime import datetime, timedelta, timezone

os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:8080"
os.environ["GOOGLE_CLOUD_PROJECT"] = "ai-templates"

from google.cloud import firestore  # noqa: E402  must import after the emulator env is set

HERE = os.path.dirname(os.path.abspath(__file__))
runpy.run_path(os.path.join(HERE, "gbp-auto-post.py"), run_name="__main__")

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

BOT = "zz-verify-gbp-bot"
PLACE = "verify-place-1"
LAT, LNG = 40.5622, -111.9297
now = datetime.now(timezone.utc)
bot_ref = db.document(f"bots/{BOT}")
bot_ref.update({
    "localDetails": {
        "place_id": PLACE,
        "cid_hex": "0x1:0xabc",
        "latitude": LAT,
        "longitude": LNG,
        "category": "Roofing contractor",
        "title_actual": "ZZ Verify Roofing",
    },
})


def grid(base_rank):
    points = []
    for row in range(7):
        for col in range(7):
            rank = min(21, base_rank + abs(row - 3) * 2 + abs(col - 3) * 2)
            points.append({
                "lat": LAT + (row - 3) * 0.009,
                "lng": LNG + (col - 3) * 0.012,
                "rank": rank,
                "found": rank <= 20,
            })
    return points


COMPETITORS = [
    {"place_id": "c1", "cid": "11", "title": "Summit Roofing Co", "rating": 4.9, "reviews": 212,
     "category": "Roofing contractor", "photos": 85, "averageRank": 2.4, "appearances": 49},
    {"place_id": "c2", "cid": "12", "title": "Wasatch Roof Pros", "rating": 4.8, "reviews": 96,
     "category": "Roofing contractor", "photos": 40, "averageRank": 4.1, "appearances": 47},
    {"place_id": "c3", "cid": "13", "title": "Jordan Valley Roofing", "rating": 4.7, "reviews": 61,
     "category": "Roofing contractor", "photos": 22, "averageRank": 6.8, "appearances": 41},
    {"place_id": "c4", "cid": "14", "title": "Peak Exteriors", "rating": 4.6, "reviews": 18,
     "category": "Siding contractor", "photos": 9, "averageRank": 11.3, "appearances": 30},
]

runs = bot_ref.collection("analyticsLocal")
for old in runs.stream():
    old.reference.delete()
for label, days_ago, base, competitors in (("first", 40, 12, None), ("latest", 10, 8, COMPETITORS)):
    created = now - timedelta(days=days_ago)
    doc = {
        "heatmap_data": grid(base),
        "createdAt": created,
        "createdAtUnix": int(created.timestamp()),
        "keyword": "roofing contractor",
        "business_name": "ZZ Verify Roofing",
        "grid_size": 7,
        "spacing_km": 1,
        "type": "local_heatmap",
        "place_id": PLACE,
        "cid_hex": "0x1:0xabc",
        "latitude": LAT,
        "longitude": LNG,
    }
    if competitors is not None:
        doc["competitors"] = competitors
    runs.document(f"zz-verify-heatmap-{label}").set(doc)

print(f"[seed] bots/{BOT}: localDetails on {PLACE}, first + latest heatmap runs, 4 competitors")
