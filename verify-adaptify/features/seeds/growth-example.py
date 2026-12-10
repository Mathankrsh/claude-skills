#!/usr/bin/env python3
"""Seed the growth example card (agent-led setup pilot). Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\growth-example.py

Creates an Auth emulator user on the onboarding pilot list (the card shows
only to pilot viewers) and four new sites in setup, one per card state:
ready, fallback, loading, and an old site with no result (shows the setup
hero). The base seed's test@adaptify.dev user is added to every site as the
non-pilot control viewer. Every bot keeps dontTrigger: true, so /train_bot
returns early and no pipeline runs.
"""

import json
import os
import sys
import urllib.request
from datetime import datetime, timedelta, timezone

os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:8080"
os.environ["GOOGLE_CLOUD_PROJECT"] = "ai-templates"

from google.cloud import firestore  # noqa: E402  must import after the emulator env is set

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

AUTH = "http://127.0.0.1:9099"
PILOT_EMAIL = "mathanbuilds@gmail.com"
PILOT_PASSWORD = "pilot-local-123"
BASE_BOT = "local-test-bot-001"

# Indexed curve ("before" = 100) of a real HVAC site, read 2026-11-09.
HVAC_CURVE = [
    ("before", 175, 78966), ("2025-08", 161, 92524), ("2025-09", 150, 71601), ("2025-10", 149, 55816),
    ("2025-11", 241, 60408), ("2025-12", 232, 80761), ("2026-01", 207, 85489), ("2026-02", 200, 62276),
    ("2026-03", 183, 76807), ("2026-04", 180, 61500), ("2026-05", 249, 84138), ("2026-06", 365, 92802),
    ("2026-07", 383, 82658), ("2026-08", 344, 228290), ("2026-09", 366, 500758), ("2026-10", 347, 549522),
    ("2026-11", 345, 553286),
]


def _auth(path, payload):
    req = urllib.request.Request(
        f"{AUTH}/identitytoolkit.googleapis.com/v1/{path}?key=fake-api-key",
        data=json.dumps(payload).encode(),
        headers={"Content-Type": "application/json", "Authorization": "Bearer owner"},
        method="POST",
    )
    return json.loads(urllib.request.urlopen(req, timeout=10).read().decode())


def pilot_uid():
    """Sign up (or sign in) the pilot viewer, then mark the email verified."""
    try:
        uid = _auth("accounts:signUp", {"email": PILOT_EMAIL, "password": PILOT_PASSWORD})["localId"]
    except urllib.error.HTTPError:
        uid = _auth("accounts:signInWithPassword", {"email": PILOT_EMAIL, "password": PILOT_PASSWORD})["localId"]
    _auth("projects/ai-templates/accounts:update", {"localId": uid, "emailVerified": True})
    return uid


def curve():
    base_c, base_i = HVAC_CURVE[0][1], HVAC_CURVE[0][2]
    return [
        {"month": m, "clicks": round(c / base_c * 100), "impressions": round(i / base_i * 100)}
        for m, c, i in HVAC_CURVE
    ]


def smooth(points, start, end):
    """Same S-curve as metrics.typical_series."""
    return [start + (end - start) * (3 * (i / (points - 1)) ** 2 - 2 * (i / (points - 1)) ** 3) for i in range(points)]


def site(bot_id, name, url, uids, created_at, growth=None):
    doc = {
        "dontTrigger": True,
        "userId": uids[0],
        "teams": uids,
        "sourceUrl": url,
        "botName": name,
        "companyName": name,
        "companyInfo": f"{name}: residential heating and air conditioning repair.",
        "status": "ready",
        "createdAt": created_at,
        "paidUser": "growth",
    }
    db.document(f"bots/{bot_id}").set(doc)
    if growth is not None:
        db.document(f"bots/{bot_id}").update({"growthExample": growth})


def main():
    base = db.document(f"bots/{BASE_BOT}").get()
    if not base.exists:
        sys.exit(f"bots/{BASE_BOT} missing: run the base seed first")
    control_uid = base.to_dict().get("userId")
    uid = pilot_uid()
    # Paid like the base seed's user, so no trial modal covers the dashboard.
    db.document(f"users/{uid}").set({
        "email": PILOT_EMAIL,
        "displayName": "Pilot Viewer",
        "createdAt": datetime.now(timezone.utc),
        "paidUser": "growth",
        "paid": True,
        "paymentType": "test",
        "textCount": 0,
        "stepsSeen": [],
        "paymentStatusChecked": True,
    }, merge=True)
    now = datetime.now(timezone.utc)
    uids = [uid, control_uid]
    done = {"computedAt": now, "requestId": "seed", "niche": "HVAC", "nicheNoun": "HVAC business"}

    # Example whose DR did not rise: real clicks and impressions, typical DR +3.
    ready_curve = curve()
    typical_dr = smooth(len(ready_curve), 0, 3)
    site("zz-growth-ready", "Windy City HVAC", "https://windycity-hvac.example.com", uids, now, {
        **done, "status": "ready", "clicksGrowthPct": 97, "impressionsGrowthPct": 601, "months": 14,
        "drGrowthPoints": 3, "typical": ["dr"],
        "curve": [{**p, "dr": round(d, 1)} for p, d in zip(ready_curve, typical_dr)],
    })
    # No example: the typical first-year projection, as metrics.projection() writes it.
    clicks, impressions, dr = smooth(13, 100, 148), smooth(13, 100, 136), smooth(13, 0, 3)
    site("zz-growth-fallback", "Lakeside Bakery", "https://lakeside-bakery.example.com", uids, now, {
        **done, "status": "fallback", "niche": "Restaurants and food", "nicheNoun": "food business",
        "fallback": {
            "clicksGrowthPct": 48, "impressionsGrowthPct": 36, "drGrowthPoints": 3, "estimated": True,
            "curve": [
                {"month": f"m{i}", "clicks": round(clicks[i]), "impressions": round(impressions[i]), "dr": round(dr[i], 1)}
                for i in range(13)
            ],
        },
    })
    site("zz-growth-loading", "Prairie Air", "https://prairie-air.example.com", uids, now, {
        "status": "computing", "requestId": "seed", "requestedAt": now, "startedAt": now,
    })
    # Setup started (dismissed modal, goals picked): PROGRESS, as in Mathan's
    # live test on George Brazil HVAC. The card must stay above the checklist.
    site("zz-growth-progress", "Brazil Heating & Air", "https://brazil-hvac.example.com", uids, now, {
        **done, "status": "ready", "clicksGrowthPct": 97, "impressionsGrowthPct": 601, "months": 14,
        "curve": curve(),
    })
    db.document("bots/zz-growth-progress").update({
        "setupWizard": {"dismissed": True, "goals": {"content": True}, "startedAt": now},
    })
    # Domain Rating rose: the George Brazil dry run's example (DR +4 points).
    dr_gain = [0, 0.0, 0.0, -1.0, -1.0, 0.0, 1.0, 0.0, 3.0, 2.0, 0.0, 1.0, 1.0, 3.0, 5.0, 5.0, 4.0]
    site("zz-growth-dr", "George Brazil HVAC Test", "https://george-hvac.example.com", uids, now, {
        **done, "status": "ready", "clicksGrowthPct": 103, "impressionsGrowthPct": 645, "months": 14,
        "drGrowthPoints": 4, "curve": [{**p, "dr": d} for p, d in zip(curve(), dr_gain)],
    })
    site("zz-growth-none", "Old Oak Roofing", "https://old-oak-roofing.example.com", uids, now - timedelta(days=2))
    print(f"[seed] pilot viewer {PILOT_EMAIL} uid={uid} (emailVerified)")
    print("[seed] bots zz-growth-ready, zz-growth-fallback, zz-growth-loading, zz-growth-none")


if __name__ == "__main__":
    main()
