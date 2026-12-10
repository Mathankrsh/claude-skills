#!/usr/bin/env python3
"""Seed agent-led site setup (beta flag agentOnboarding). Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\agent-onboarding.py

Turns the agentOnboarding flag on for the base seed's user and creates
bots/zz-verify-onboarding-bot: every setup step before the first-article pick
is done, the first-article opt-in is set, and nothing is published, so the
wizard hands back to the agent as soon as it opens. The bot keeps
dontTrigger: true, so /train_bot returns early and no pipeline runs.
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
ONBOARDING_BOT = "zz-verify-onboarding-bot"


def main():
    base = db.document(f"bots/{BASE_BOT}").get()
    if not base.exists:
        sys.exit(f"bots/{BASE_BOT} missing: run the base seed first")
    uid = base.to_dict().get("userId")
    if not uid:
        sys.exit(f"bots/{BASE_BOT} has no userId")
    now = datetime.now(timezone.utc)

    db.document(f"users/{uid}").set({"agentOnboarding": True}, merge=True)

    bot_ref = db.document(f"bots/{ONBOARDING_BOT}")
    bot_ref.set({
        "dontTrigger": True,
        "userId": uid,
        "teams": [uid],
        "sourceUrl": "https://northstar-hvac.example.com",
        "botName": "Northstar HVAC",
        "companyName": "Northstar HVAC",
        "companyInfo": "Commercial HVAC installation and maintenance for office buildings in Austin, Texas.",
        "status": "ready",
        "createdAt": now,
        "paidUser": "growth",
        "autoPublishEvery": 2,
        "websitePlatform": "wordpress",
        "publishParams": {"platform": "VA"},
        "searchConsoleConnection": {
            "status": "connected",
            "matchedProperty": "https://northstar-hvac.example.com/",
        },
        "customInstruction": "Use US English.",
        "setupWizard": {
            "goals": {"content": True},
            "startedAt": now,
            "keywordSource": "smart",
            "brand": {"completedAt": now},
            "articlePreview": {"optedInAt": now},
        },
    })
    # Clear any agent fields from an earlier drive so the run starts at setup.
    bot_ref.update({
        "setupWizard.agentOnboarding": firestore.DELETE_FIELD,
        "setupWizard.completedAt": firestore.DELETE_FIELD,
    })
    print(f"[seed] users/{uid}.agentOnboarding = true")
    print(f"[seed] bots/{ONBOARDING_BOT} ready for agent-led setup")


if __name__ == "__main__":
    main()
