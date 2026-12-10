#!/usr/bin/env python3
"""Seed the Local SEO redesign drive (Aleksandar's "1b" design on real data).
Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\local-seo-alex-design.py

Runs seeds/gbp-batch2.py first (bot zz-verify-gbp-bot: connected profile,
auto-post on, a 40-day category run with every point 20+, a 10-day category
run with competitors and `top`). Then adds:
- localSeoKeywords: the category and "emergency roof repair";
- `customers` on the 10-day run, and a third category run 2 days old with
  `customers` and competitors;
- two "emergency roof repair" runs (25 days and 12 hours old, so the newer one reads "Scanned today") with competitors, the
  newer one with `customers`;
- directoryListings in_progress with six real Synup directory rows: Bing
  needs attention with a note, Hotfrog live with a link, the rest in progress.
The bot keeps dontTrigger: true, so a keyword the page adds never starts a scan.
"""

import os
import runpy
import sys
from datetime import datetime, timedelta, timezone

os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:8080"
os.environ["GOOGLE_CLOUD_PROJECT"] = "ai-templates"

from google.cloud import firestore  # noqa: E402  must import after the emulator env is set

HERE = os.path.dirname(os.path.abspath(__file__))
sys.argv = [sys.argv[0], "two"]
runpy.run_path(os.path.join(HERE, "gbp-batch2.py"), run_name="__main__")

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

BOT = "zz-verify-gbp-bot"
PLACE = "verify-place-1"
LAT, LNG = 40.5622, -111.9297
now = datetime.now(timezone.utc)
bot_ref = db.document(f"bots/{BOT}")
runs = bot_ref.collection("analyticsLocal")
uid = bot_ref.get().to_dict()["userId"]
email = (db.document(f"users/{uid}").get().to_dict() or {}).get("email", "")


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


def competitors(shift=0.0):
    rows = [
        ("c1", "Summit Roofing Co", 4.9, 212, 2.4),
        ("c2", "Wasatch Roof Pros", 4.8, 96, 4.1),
        ("c3", "Jordan Valley Roofing", 4.7, 61, 6.8),
        ("c4", "Peak Exteriors", 4.6, 18, 7.5),
        ("c5", "Riverton Roof Repair", 4.4, 33, 8.2),
        ("c6", "Bluffdale Roofing", 4.3, 12, 9.0),
    ]
    return [
        {"place_id": pid, "cid": pid, "title": title, "rating": rating, "reviews": reviews,
         "category": "Roofing contractor", "averageRank": round(avg + shift, 1), "appearances": 40}
        for pid, title, rating, reviews, avg in rows
    ]


def run_doc(keyword, days_ago, base, comps=None, customers=None):
    created = now - timedelta(days=days_ago)
    doc = {
        "heatmap_data": grid(base),
        "createdAt": created,
        "createdAtUnix": int(created.timestamp()),
        "keyword": keyword,
        "business_name": "ZZ Verify Roofing",
        "grid_size": 7,
        "spacing_km": 1,
        "type": "local_heatmap",
        "place_id": PLACE,
        "cid_hex": "0x1:0xabc",
        "latitude": LAT,
        "longitude": LNG,
    }
    if comps is not None:
        doc["competitors"] = comps
    if customers is not None:
        doc["customers"] = {
            **customers,
            "periodStart": (created - timedelta(days=28)).date().isoformat(),
            "periodEnd": (created - timedelta(days=1)).date().isoformat(),
        }
    return doc


# The 10-day category run gets saved totals; gbp-batch2 kept its grid and `top`.
runs.document("zz-verify-heatmap-latest").update({
    "customers": {"calls": 9, "websiteClicks": 14, "directions": 5,
                  "periodStart": (now - timedelta(days=38)).date().isoformat(),
                  "periodEnd": (now - timedelta(days=11)).date().isoformat()},
})
runs.document("zz-verify-heatmap-recent").set(
    run_doc("roofing contractor", 2, 4, competitors(-0.3), {"calls": 12, "websiteClicks": 21, "directions": 7}))
runs.document("zz-verify-heatmap-emergency-1").set(run_doc("emergency roof repair", 25, 10, competitors(1.0)))
runs.document("zz-verify-heatmap-emergency-2").set(
    run_doc("emergency roof repair", 0.5, 6, competitors(0.5), {"calls": 4, "websiteClicks": 6, "directions": 2}))

bot_ref.update({
    "localSeoKeywords": [
        {"keyword": "Roofing contractor", "addedAt": None, "source": "category"},
        {"keyword": "emergency roof repair", "addedAt": now - timedelta(days=25), "source": "suggestion"},
    ],
    "runLocalHeatmapKeywords": firestore.DELETE_FIELD,
    "runLocalHeatmap": firestore.DELETE_FIELD,
    "runLocalHeatmapAck": firestore.DELETE_FIELD,
    "runLocalHeatmapErr": firestore.DELETE_FIELD,
    "gbpConnection.reviewReplies": firestore.DELETE_FIELD,
    "gbpConnection.profile.description": "Roofing in Riverton.",
    "directoryListings": {
        "status": "in_progress",
        "requestedAt": now - timedelta(days=12),
        "requestedBy": {"uid": uid, "email": email},
        "updatedAt": now - timedelta(days=1),
        "details": {
            "name": "ZZ Verify Roofing",
            "address": "12 Main St, Charlotte, NC 28202",
            "phone": "(704) 555-0100",
            "website": "https://zz-verify-gbp.example.com/",
            "category": "Roofing contractor",
            "hours": ["Mon 08:00–17:00", "Tue 08:00–17:00", "Wed 08:00–17:00", "Thu 08:00–17:00", "Fri 08:00–17:00"],
            "description": "Roofing in Riverton.",
            "extraCategories": [],
            "serviceAreas": [],
            "serviceAreaOnly": False,
            "openingYear": None,
            "mapsUrl": "https://maps.google.com/?cid=1",
            "logoUrl": "",
            "photoUrls": [],
            "placeId": PLACE,
        },
        "liveCount": 1,
        "totalCount": 6,
        "agencyNote": "",
        "internalNote": "",
        "directories": [
            {"name": "Hotfrog", "status": "live", "url": "https://www.hotfrog.com/company/zz-verify-roofing", "note": ""},
            {"name": "Bing", "status": "needs_attention", "url": "",
             "note": "Bing needs a code sent to the business phone. Tell us when someone can take the call."},
            {"name": "Brownbook", "status": "in_progress", "url": "", "note": ""},
            {"name": "EZLocal", "status": "in_progress", "url": "", "note": ""},
            {"name": "iBegin", "status": "in_progress", "url": "", "note": ""},
            {"name": "Speedy Local", "status": "in_progress", "url": "", "note": ""},
        ],
    },
})
print(f"[seed] bots/{BOT}: 2 keywords, 3 category runs + 2 emergency runs, listings in_progress with 6 directories")
