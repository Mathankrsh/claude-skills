#!/usr/bin/env python3
"""Seed bots/demo_site with a connected Google profile and an in-progress
directory listing request with no directory list yet. Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\directory-listings-per-directory.py

Gives the base user the admin role claim, so run it before the drive signs in.
Turns gbpBeta on for the base user's team, so the Local SEO tabs show. The bot
doc carries dontTrigger: true, so /train_bot returns early on every save.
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

AUTH = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/ai-templates/accounts:update"
BASE_BOT = "local-test-bot-001"
BOT = "demo_site"
PLACE = "demo-place-1"


def set_admin_claim(uid):
    body = json.dumps({"localId": uid, "customAttributes": json.dumps({"role": "admin"})}).encode()
    req = urllib.request.Request(AUTH, data=body, method="POST", headers={
        "Content-Type": "application/json", "Authorization": "Bearer owner"})
    with urllib.request.urlopen(req) as resp:
        resp.read()
    print(f"[seed] admin claim on uid={uid}")


def main():
    base = db.document(f"bots/{BASE_BOT}").get()
    if not base.exists:
        sys.exit(f"bots/{BASE_BOT} missing: run the base seed first")
    uid = base.to_dict().get("userId")
    email = db.document(f"users/{uid}").get().to_dict().get("email", "")
    now = datetime.now(timezone.utc)

    set_admin_claim(uid)
    db.document(f"teams/{uid}").update({"gbpBeta": True})

    db.document(f"bots/{BOT}").set({
        "dontTrigger": True,
        "userId": uid,
        "teams": [uid],
        "sourceUrl": "https://demo-business.example.com",
        "botName": "Demo Business",
        "companyName": "Demo Business",
        "status": "ready",
        "paidUser": "growth",
        "createdAt": now - timedelta(days=30),
        "publishParams": {"platform": "VA"},
        "gbpConnection": {
            "status": "connected",
            "attemptId": "demo-attempt-1",
            "googleEmail": "agency-owner@example.com",
            "accountName": "accounts/111",
            "locationName": "locations/333",
            "checkedAt": now - timedelta(hours=3),
            "profile": {
                "title": "Demo Business",
                "address": "",
                "phone": "+1 801 555 0100",
                "websiteUri": "https://demo-business.example.com/",
                "primaryCategory": "Marketing agency",
                "serviceAreas": ["Lehi, UT"],
                "serviceAreaOnly": True,
                "placeId": PLACE,
                "verified": True,
                "syncedAt": now - timedelta(hours=3),
            },
        },
        "directoryListings": {
            "status": "in_progress",
            "requestedAt": now - timedelta(days=2),
            "requestedBy": {"uid": uid, "email": email},
            "details": {
                "name": "Demo Business",
                "address": "",
                "phone": "+1 801 555 0100",
                "website": "https://demo-business.example.com/",
                "category": "Marketing agency",
                "hours": [],
                "description": "",
                "extraCategories": [],
                "serviceAreas": ["Lehi, UT"],
                "serviceAreaOnly": True,
                "openingYear": None,
                "mapsUrl": "",
                "logoUrl": "",
                "photoUrls": [],
                "placeId": PLACE,
            },
            "liveCount": None,
            "totalCount": None,
            "agencyNote": "",
            "internalNote": "",
        },
    })
    print(f"[seed] bots/{BOT}: connected profile, directoryListings in_progress with no directories; gbpBeta on teams/{uid}")


if __name__ == "__main__":
    main()
