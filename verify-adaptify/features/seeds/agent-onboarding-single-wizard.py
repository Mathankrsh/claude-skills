#!/usr/bin/env python3
"""Seed agent-led setup, one pass through the wizard. Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\agent-onboarding-single-wizard.py [--old-pilot]

The pilot gate is a verified email on a fixed list, not a user flag. This
creates the Auth emulator user mathanbuilds@gmail.com (emailVerified) and
writes bots/demo_site owned by it: every setup step before the first-article
pick is done, and a ready pick (kw-pick) waits on the pick screen. The base
seed's test@adaptify.dev user is added to the site as the non-pilot control
viewer.

No dontTrigger: the first-article accept handler skips dontTrigger bots.
autoPublishEvery is 0, so writing can start only in click mode.

--old-pilot also records setupReadyAt and briefCompletedAt with no pick
approval: an older pilot site whose brief finished before the pick moved into
the wizard.
"""

import json
import os
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone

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
BOT = "demo_site"
PICK_ID = "kw-pick"
PICK_KEYWORD = "commercial hvac maintenance austin"
PICK_CLUSTER = "commercial hvac maintenance"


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


def main():
    old_pilot = "--old-pilot" in sys.argv
    base = db.document(f"bots/{BASE_BOT}").get()
    if not base.exists:
        sys.exit(f"bots/{BASE_BOT} missing: run the base seed first")
    control_uid = base.to_dict().get("userId")
    uid = pilot_uid()
    now = datetime.now(timezone.utc)

    # Paid like the base seed's user, so no trial modal covers the dashboard.
    db.document(f"users/{uid}").set({
        "email": PILOT_EMAIL,
        "displayName": "Pilot Viewer",
        "createdAt": now,
        "paidUser": "growth",
        "paid": True,
        "paymentType": "test",
        "textCount": 0,
        "stepsSeen": [],
        "paymentStatusChecked": True,
    }, merge=True)

    bot_ref = db.document(f"bots/{BOT}")
    # Start clean: drop keywords from an earlier drive (emulator only).
    for kw in bot_ref.collection("keywords").stream():
        kw.reference.delete()

    setup_wizard = {
        "goals": {"content": True},
        "startedAt": now,
        "keywordSource": "smart",
        "brand": {"completedAt": now},
        "articlePreview": {
            "optedInAt": now,
            "status": "ready",
            "article": {
                "keyword": PICK_KEYWORD,
                "title": "Commercial HVAC Maintenance in Austin: A Facility Manager's Checklist",
                "selectedKeywordId": PICK_ID,
                "cluster": PICK_CLUSTER,
            },
        },
    }
    if old_pilot:
        setup_wizard["agentOnboarding"] = {"setupReadyAt": now, "briefCompletedAt": now, "skipsRecorded": True}

    # set() replaces the whole doc, so setupWizard.completedAt, agentOnboarding
    # (unless --old-pilot) and any first-article record from an earlier drive go.
    bot_ref.set({
        "userId": uid,
        "createdByUserId": uid,
        "teams": [uid, control_uid],
        "sourceUrl": "https://northstar-hvac.example.com",
        "botName": "Northstar HVAC",
        "companyName": "Northstar HVAC",
        "companyInfo": "Commercial HVAC installation and maintenance for office buildings in Austin, Texas.",
        "status": "ready",
        "createdAt": now,
        "paidUser": "growth",
        "nrArticles": 0,
        "autoPublishEvery": 0,
        "websitePlatform": "wordpress",
        "publishParams": {"platform": "VA"},
        "searchConsoleConnection": {
            "status": "connected",
            "matchedProperty": "https://northstar-hvac.example.com/",
        },
        "customInstruction": "Use US English.",
        "setupWizard": setup_wizard,
    })
    bot_ref.collection("keywords").document(PICK_ID).set({
        "keyword": PICK_KEYWORD,
        "title": "Commercial HVAC Maintenance in Austin: A Facility Manager's Checklist",
        "status": "added",
        "onboardingPick": True,
        "isTopic": True,
        "topic_cluster": PICK_CLUSTER,
        "listedAsKeyword": True,
        "createdAt": now,
    })
    print(f"[seed] pilot viewer {PILOT_EMAIL} uid={uid} (emailVerified); control uid={control_uid}")
    print(f"[seed] bots/{BOT} at the first-article pick, keywords/{PICK_ID} ready"
          + (" (old pilot: brief already done)" if old_pilot else ""))


if __name__ == "__main__":
    main()
