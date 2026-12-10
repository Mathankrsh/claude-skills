#!/usr/bin/env python3
"""Seed the Local SEO "AI answers" drive. Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\local-ai-answers.py

Creates or resets bots/zz-verify-ai-answers-bot, owned by the base seed's user,
with gbpBeta on the user's team, a linked profile "Harmony Electric" in
Parker, CO with two service areas, and three tracked keywords, each with a
scan. Then the AI answer checks:
- "electrician": an older done check (every cell Not mentioned, must NOT show) and
  the newest done check, checked 2 days ago:
    Parker       ChatGPT Mentioned         Gemini Mentioned
    Castle Rock  ChatGPT Not mentioned     Gemini Mentioned 1 of 2 -> Write for Castle Rock
    Centennial   ChatGPT Mentioned 1 of 2  Gemini Not checked      -> Article planned
  and a newer running re-check, which must not hide that table.
  Castle Rock's misses name AJC Electric and Stone Electric (and our own name,
  which must be left out). Centennial's Gemini error answer names "Error Only
  Co", which must be left out too.
- "emergency electrician": running, townCount 3.
- "panel upgrade": failed.
Plus keywords/zz-ai-planned-centennial with originalPrompt
"Who is the best electrician in Centennial, CO?" (Centennial has no stored
question, so the page rebuilds it).
The bot carries dontTrigger: true, so /train_bot returns early. The recipe
turns it off only for its last step, the first-check request.
"""

import os
import sys
from datetime import datetime, timedelta, timezone

os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:8080"
os.environ["GOOGLE_CLOUD_PROJECT"] = "ai-templates"

from google.cloud import firestore  # noqa: E402  must import after the emulator env is set

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

BASE_BOT = "local-test-bot-001"
BOT = "zz-verify-ai-answers-bot"
PLACE = "verify-place-harmony"
LAT, LNG = 39.5186, -104.7614
OWN = "Harmony Electric"

base = db.document(f"bots/{BASE_BOT}").get()
if not base.exists:
    sys.exit(f"bots/{BASE_BOT} missing: run the base seed first")
uid = base.to_dict().get("userId")
now = datetime.now(timezone.utc)
db.document(f"teams/{uid}").update({"gbpBeta": True})

bot_ref = db.document(f"bots/{BOT}")
for sub in ("localAiAnswers", "analyticsLocal", "keywords"):
    for old in bot_ref.collection(sub).stream():
        old.reference.delete()

bot_ref.set({
    "dontTrigger": True,
    "userId": uid,
    "teams": [uid],
    "sourceUrl": "https://zz-verify-harmony.example.com",
    "botName": OWN,
    "companyName": OWN,
    "status": "ready",
    "paidUser": "growth",
    "createdAt": now - timedelta(days=60),
    "publishParams": {"platform": "VA"},
    # The agency shows Local SEO in the client portal.
    "reportParams": {"menuParams": {"localSeoReport": True}},
    "localDetails": {
        "place_id": PLACE,
        "cid_hex": "0x1:0xdef",
        "latitude": LAT,
        "longitude": LNG,
        "category": "Electrician",
        "title_actual": OWN,
    },
    "localSeoKeywords": [
        {"keyword": "electrician", "addedAt": None, "source": "category"},
        {"keyword": "emergency electrician", "addedAt": now - timedelta(days=20), "source": "suggestion"},
        {"keyword": "panel upgrade", "addedAt": now - timedelta(days=20), "source": "suggestion"},
    ],
    "gbpConnection": {
        "status": "connected",
        "attemptId": "verify-attempt-harmony",
        "accountName": "accounts/111",
        "locationName": "locations/harmony",
        "googleEmail": "agency-owner@example.com",
        "checkedAt": now - timedelta(hours=3),
        "profile": {
            "title": OWN,
            "address": "11479 S. Pine Dr M-53, Parker, CO 80134",
            "serviceAreas": ["Castle Rock, CO, USA", "Centennial, CO, USA"],
            "phone": "(303) 555-0142",
            "websiteUri": "https://zz-verify-harmony.example.com/",
            "primaryCategory": "Electrician",
            "mapsUri": "https://maps.google.com/?cid=2",
            "placeId": PLACE,
            "verified": True,
            "syncedAt": now - timedelta(hours=3),
        },
    },
})


def grid(base_rank):
    return [
        {"lat": LAT + (r - 3) * 0.009, "lng": LNG + (c - 3) * 0.012,
         "rank": min(21, base_rank + abs(r - 3) * 2 + abs(c - 3) * 2),
         "found": min(21, base_rank + abs(r - 3) * 2 + abs(c - 3) * 2) <= 20}
        for r in range(7) for c in range(7)
    ]


COMPETITORS = [
    {"place_id": "e1", "cid": "21", "title": "AJC Electric", "rating": 4.9, "reviews": 310,
     "category": "Electrician", "averageRank": 2.1, "appearances": 49},
    {"place_id": "e2", "cid": "22", "title": "Stone Electric", "rating": 4.8, "reviews": 140,
     "category": "Electrician", "averageRank": 3.6, "appearances": 46},
    {"place_id": "e3", "cid": "23", "title": "Mr. Electric of Parker", "rating": 4.6, "reviews": 88,
     "category": "Electrician", "averageRank": 6.2, "appearances": 40},
]

runs = bot_ref.collection("analyticsLocal")
for doc_id, keyword, days_ago, base_rank in (
    ("zz-ai-run-electrician-1", "electrician", 35, 10),
    ("zz-ai-run-electrician-2", "electrician", 3, 6),
    ("zz-ai-run-emergency", "emergency electrician", 1, 8),
    ("zz-ai-run-panel", "panel upgrade", 2, 9),
):
    created = now - timedelta(days=days_ago)
    runs.document(doc_id).set({
        "heatmap_data": grid(base_rank),
        "createdAt": created,
        "createdAtUnix": int(created.timestamp()),
        "keyword": keyword,
        "business_name": OWN,
        "grid_size": 7,
        "spacing_km": 1,
        "type": "local_heatmap",
        "place_id": PLACE,
        "cid_hex": "0x1:0xdef",
        "latitude": LAT,
        "longitude": LNG,
        "competitors": COMPETITORS,
    })


def answer(named, instead=(), error=None, position=None):
    return {
        "named": named,
        "position": position if named else None,
        "alsoMentioned": list(instead),
        "searchQueries": ["best electrician colorado"],
        "text": "Here are some well reviewed electricians nearby.",
        "error": error,
    }


def town(name, chatgpt, gemini, question=True):
    row = {"town": name, "region": "CO", "country": "US",
           "engines": {"chatgpt": {"answers": chatgpt}, "gemini": {"answers": gemini}}}
    if question:  # a check without it makes the page rebuild the question
        row["question"] = f"Who is the best electrician in {name}, CO?"
    return row


def check(keyword, status, started_days, towns, town_count=None, checked=True):
    started = now - timedelta(days=started_days)
    return {
        "keyword": keyword,
        "keywordKey": keyword.lower(),
        "businessName": OWN,
        "gbpLocationName": "locations/harmony",
        "status": status,
        "startedAt": started,
        "checkedAt": started + timedelta(minutes=4) if checked else None,
        "townCount": town_count if town_count is not None else len(towns),
        "towns": towns,
    }


checks = bot_ref.collection("localAiAnswers")
miss = [answer(False, ["Old Rival Electric"]), answer(False, ["Old Rival Electric"])]
checks.document("zz-ai-electrician-old").set(check("electrician", "done", 33, [
    town("Parker", miss, miss),
    town("Castle Rock", miss, miss),
    town("Centennial", miss, miss),
]))
checks.document("zz-ai-electrician-new").set(check("electrician", "done", 2, [
    town("Parker", [answer(True, position=1), answer(True, position=2)],
         [answer(True, position=1), answer(True, position=1)]),
    town("Castle Rock",
         [answer(False, ["AJC Electric", "Stone Electric", OWN]), answer(False, ["AJC Electric"])],
         [answer(True, ["Stone Electric"], position=3), answer(False, ["stone electric"])]),
    town("Centennial",
         [answer(True, position=2), answer(False, ["Mr. Electric of Parker"])],
         [answer(False, ["Error Only Co"], error="TimeoutError: no answer"), answer(False, ["AJC Electric"])], question=False),
]))
# A monthly re-check of "electrician" started minutes ago: the table above
# must stay, with "Checking again now" beside its date.
checks.document("zz-ai-electrician-recheck").set(
    check("electrician", "running", 0.005, [], town_count=3, checked=False))
checks.document("zz-ai-emergency-running").set(
    check("emergency electrician", "running", 0.01, [], town_count=3, checked=False))
checks.document("zz-ai-panel-failed").set(check("panel upgrade", "failed", 1, [], town_count=3))

bot_ref.collection("keywords").document("zz-ai-planned-centennial").set({
    "keyword": "best electrician in centennial",
    "originalPrompt": "Who is the best electrician in Centennial, CO?",
    "status": "planned",
    "isTopic": False,
    "type": "geoPrompt",
    "plannedDate": now + timedelta(days=5),
    "addedDone": now - timedelta(days=1),
    "dontTrigger": True,
    "source": "zz-verify",
})

print(f"[seed] bots/{BOT} for uid={uid}: 3 keywords with scans, 5 localAiAnswers checks, 1 planned prompt; gbpBeta on teams/{uid}")
