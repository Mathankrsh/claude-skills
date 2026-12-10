#!/usr/bin/env python3
"""Seed the autopilot-settings bot. Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\autopilot-settings.py

Creates or resets bots/zz-verify-autopilot, owned by the base seed's user:
Search Console connected (structured state), manual "VA" publishing so
one-click publishing counts as set up, cadence Weekly (autoPublishEvery 5),
automatic publishing, GEO articles on, no lastRescheduledAt.

The bot is NOT in LOCAL_TEST_BOT_IDS, so the bridge forwards its /train_bot
events. The first write carries dontTrigger: true so /train_bot returns early
(no new-site pipeline). The second write removes dontTrigger; by then the
old doc already has sourceUrl, so it is not a new site and the cadence is
unchanged, so no reschedule runs.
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
BOT = "zz-verify-autopilot"


def main():
    base = db.document(f"bots/{BASE_BOT}").get()
    if not base.exists:
        sys.exit(f"bots/{BASE_BOT} missing: run the base seed first")
    uid = base.to_dict().get("userId")
    if not uid:
        sys.exit(f"bots/{BASE_BOT} has no userId")

    ref = db.document(f"bots/{BOT}")
    ref.set({
        "dontTrigger": True,
        "userId": uid,
        "teams": [uid],
        "sourceUrl": "https://zz-verify-autopilot.example.com",
        "botName": "ZZ Verify Autopilot",
        "companyName": "ZZ Verify Autopilot",
        "status": "ready",
        "paidUser": "growth",
        "createdAt": datetime.now(timezone.utc),
        "autoPublishEvery": 5,
        "websitePlatform": "other",
        "publishParams": {
            "platform": "VA",
            "approvalRequiredAgency": False,
        },
        "searchConsoleConnection": {
            "status": "connected",
            "matchedProperty": "https://zz-verify-autopilot.example.com/",
        },
        "autoPilotSettings": {"autoCreateGeoArticles": True},
    })
    ref.update({"dontTrigger": firestore.DELETE_FIELD})
    print(f"[seed] bots/{BOT} for uid={uid}")


if __name__ == "__main__":
    main()
