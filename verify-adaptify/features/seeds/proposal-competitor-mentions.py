#!/usr/bin/env python3
"""Seed three proposal bots for the proposal-competitor-mentions drive. Emulator only, idempotent.

    article-writer-cloud-repo\venv\Scripts\python.exe .claude\skills\verify-adaptify\features\seeds\proposal-competitor-mentions.py

Each bot has a published proposal with one Competitive Analysis row and the
same audit competitors. They differ only in the AI visibility state:
measured (a report exists), measuring (analysis running), unavailable (failed).
"""

import os
import sys
from datetime import datetime, timezone

os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:8080"
os.environ["GOOGLE_CLOUD_PROJECT"] = "ai-templates"

from google.cloud import firestore  # noqa: E402  must import after the emulator env is set

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

BASE_BOT = "local-test-bot-001"
BOTS = {
    "zz-proposal-measured": {"status": "completed"},
    "zz-proposal-measuring": {"status": "analyzing"},
    "zz-proposal-unavailable": {"status": "error"},
}
COMPETITORS = [
    {"name": "Ready Roofing LLC", "domain": "readyroofingllc.com", "organicTraffic": 13},
    {"name": "Riedl & Son Exteriors", "domain": "riedlandson.com", "organicTraffic": 177},
    {"name": "Fort Atkinson Roofing Co.", "domain": "fortatkinsonroofing.com", "organicTraffic": 4200},
    {"name": "Smith Roofing & Exteriors", "domain": "smithroofingexteriors.com", "organicTraffic": 331, "isClient": True},
]
ROW = {
    "id": "competitive-analysis-6",
    "templateType": "competitive-analysis",
    "theme": "dark",
    "backgroundColor": "#0f172a",
    "isHidden": False,
    "blocks": [{
        "id": "verify-competitive-block",
        "type": "competitiveAnalysis",
        "title": "AI Mentions vs. Organic Traffic",
        "showGeo": True,
        "showSeo": True,
        "items": [],
    }],
}
SETUP_ROW = {
    "id": "competitive-analysis-6",
    "libraryKey": "competitive-analysis",
    "label": "Competitive Analysis",
    "templateType": "competitive-analysis",
    "enabled": True,
    "order": 0,
    "group": "Strategy",
}
REPORT = {
    "totalMentions": 42,
    "totalQueries": 44,
    "measurementStatus": "completed",
    "topCompetitors": [
        {"name": "PK Contractors", "mentions": 27, "domain": "pkcontractors.net"},
        {"name": "Ready Roofing LLC", "mentions": 24, "domain": "readyroofingllc.com"},
        {"name": "Riedl & Son Exteriors", "mentions": 11, "domain": "riedlandson.com"},
    ],
    "platforms": {},
}


def main():
    base = db.document(f"bots/{BASE_BOT}").get()
    if not base.exists:
        sys.exit(f"bots/{BASE_BOT} missing: run the base seed first")
    uid = base.to_dict().get("userId")
    now = datetime.now(timezone.utc)
    for bot_id, visibility in BOTS.items():
        ref = db.document(f"bots/{bot_id}")
        ref.set({
            "dontTrigger": True,
            "userId": uid,
            "teams": [uid],
            "pitchMode": True,
            "sourceUrl": "https://www.smithroofingexteriors.com/",
            "botName": "Smith Roofing & Exteriors",
            "companyName": "Smith Roofing & Exteriors",
            "companyInfo": {"companyName": "Smith Roofing & Exteriors"},
            "status": "ready",
            "createdAt": now,
            "visibilityAnalysis": visibility,
            "proposalSiteAudit": {"status": "done", "competitors": COMPETITORS},
            "reportParams": {
                "proposalPublishedRows": [ROW],
                "proposalPublishedSetupRows": [SETUP_ROW],
                "proposalPublishedAt": now,
            },
        })
        for old in ref.collection("visibilityReports").stream():
            old.reference.delete()
        if bot_id == "zz-proposal-measured":
            ref.collection("visibilityReports").document("verify-report").set({**REPORT, "createdAt": now})
        print(f"[seed] bots/{bot_id} visibility={visibility}")


if __name__ == "__main__":
    main()
