#!/usr/bin/env python3
"""Seed a second site for the sign-in-and-dashboard drive. Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\sign-in-and-dashboard.py

Creates bots/zz-verify-switch-bot owned by the base seed's user, so the site
switcher has two sites. The bot keeps dontTrigger: true for good, so /train_bot
returns early on every event and never runs the new-site pipeline.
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
SWITCH_BOT = "zz-verify-switch-bot"


def main():
    base = db.document(f"bots/{BASE_BOT}").get()
    if not base.exists:
        sys.exit(f"bots/{BASE_BOT} missing: run the base seed first")
    uid = base.to_dict().get("userId")
    if not uid:
        sys.exit(f"bots/{BASE_BOT} has no userId")

    db.document(f"bots/{SWITCH_BOT}").set({
        "dontTrigger": True,
        "userId": uid,
        "teams": [uid],
        "sourceUrl": "https://zz-verify-second.example.com",
        "botName": "ZZ Verify Second Site",
        "companyName": "ZZ Verify Second Site",
        "status": "ready",
        "paidUser": "growth",
        "createdAt": datetime.now(timezone.utc),
    })
    print(f"[seed] bots/{SWITCH_BOT} for uid={uid}")


if __name__ == "__main__":
    main()
