#!/usr/bin/env python3
"""Seed the growth projection card (agent-led setup pilot). Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\growth-projection.py

The pilot gate is a verified email on a fixed list. This creates the Auth
emulator user mathanbuilds@gmail.com (emailVerified) and writes bots/demo_site
created by it: createdAt now, no published articles, no setupWizard, so the
site is in agent-led setup and the dashboard's top slot is the growth card.

No sourceUrl, no growthProjection, no growthExample, and dontTrigger: true.
The recipe then writes {dontTrigger: false, sourceUrl} the way site creation
does, which is the card's entry point.

preventAutoClusterGeneration: true is a cost guard only. The sourceUrl write
also runs the new-site pipeline, and its cluster step can call DataForSEO,
which the ready run allows. The growth card does not read the flag.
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

    # set() replaces the whole doc, so growthProjection, sourceUrl and
    # setupWizard from an earlier drive go.
    db.document(f"bots/{BOT}").set({
        "dontTrigger": True,
        "userId": uid,
        "createdByUserId": uid,
        "teams": [uid, control_uid],
        "botName": "Lowry Dental",
        "companyName": "Lowry Dental",
        "status": "ready",
        "createdAt": now,
        "paidUser": "growth",
        "nrArticles": 0,
        "preventAutoClusterGeneration": True,
    })
    print(f"[seed] pilot viewer {PILOT_EMAIL} uid={uid} (emailVerified); control uid={control_uid}")
    print(f"[seed] bots/{BOT} Lowry Dental in setup, no sourceUrl, no growthProjection")


if __name__ == "__main__":
    main()
