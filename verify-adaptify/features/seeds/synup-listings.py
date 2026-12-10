#!/usr/bin/env python3
"""Seed bots/demo_site with a directory listing request in one Synup state.
Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\synup-listings.py <mode>

Modes:
  requested  a new request, no Synup location. No dontTrigger, so the VA's
             Create and Link clicks reach /train_bot for real.
  creating   a create the backend has started (createStartedAt now).
  linked     linked, with directories, Synup flags and a check time.
  missing    the create stopped: Google is missing the country and category.
The last three set dontTrigger, so the backend leaves the state alone.

Gives the base user the admin role claim and turns gbpBeta on for its team.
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
MODES = ("requested", "creating", "linked", "missing", "manager-added")


def set_admin_claim(uid):
    body = json.dumps({"localId": uid, "customAttributes": json.dumps({"role": "admin"})}).encode()
    req = urllib.request.Request(AUTH, data=body, method="POST", headers={
        "Content-Type": "application/json", "Authorization": "Bearer owner"})
    with urllib.request.urlopen(req) as resp:
        resp.read()


def listing(mode, uid, email, now):
    base = {
        "status": "requested",
        "requestedAt": now - timedelta(days=2),
        "requestedBy": {"uid": uid, "email": email},
        "details": {
            "name": "Demo Business", "address": "", "phone": "+1 801 555 0100",
            "website": "https://demo-business.example.com/", "category": "Marketing agency",
            "hours": [], "description": "", "extraCategories": [], "serviceAreas": ["Lehi, UT"],
            "serviceAreaOnly": True, "openingYear": None, "mapsUrl": "", "logoUrl": "",
            "photoUrls": [], "placeId": PLACE,
        },
        "liveCount": None, "totalCount": None, "agencyNote": "", "internalNote": "",
    }
    if mode == "creating":
        base["createStartedAt"] = now
    elif mode == "manager-added":
        base["managerAccess"] = {"status": "added", "at": now, "by": email}
    elif mode == "missing":
        base["providerError"] = {"code": "missing_details", "fields": ["country", "category"], "at": now}
    elif mode == "linked":
        base.update({
            "status": "in_progress",
            "providerLocationId": "cmwswpezv000f7m688ddmi3ss",
            "providerCheckedAt": now - timedelta(hours=2),
            "providerIssues": [
                {"name": "Bing", "reason": "Missing required info. Complete the profile."},
                {"name": "EZLocal", "reason": "Address is missing or invalid."},
            ],
            "directories": [
                {"name": "Bing", "status": "in_progress", "url": "", "note": ""},
                {"name": "Hotfrog", "status": "live", "url": "https://www.hotfrog.com/company/x/demo", "note": ""},
                {"name": "EZLocal", "status": "in_progress", "url": "", "note": ""},
                {"name": "Here", "status": "in_progress", "url": "", "note": ""},
            ],
            "liveCount": 1, "totalCount": 4,
        })
    return base


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else "requested"
    if mode == "synced":
        db.document(f"bots/{BOT}").update({"directoryListings.directories": [
            {"name": "Bing", "status": "in_progress", "url": "", "note": ""},
            {"name": "Hotfrog", "status": "live", "url": "https://www.hotfrog.com/company/x/demo", "note": ""},
            {"name": "EZLocal", "status": "in_progress", "url": "", "note": ""},
            {"name": "Here", "status": "live", "url": "https://wego.here.com/demo", "note": ""},
        ]})
        print(f"[seed] bots/{BOT}: the hourly sync set Here live")
        return
    if mode not in MODES:
        sys.exit(f"mode must be one of {MODES}")
    base = db.document(f"bots/{BASE_BOT}").get()
    if not base.exists:
        sys.exit(f"bots/{BASE_BOT} missing: run the base seed first")
    uid = base.to_dict().get("userId")
    email = db.document(f"users/{uid}").get().to_dict().get("email", "")
    now = datetime.now(timezone.utc)
    set_admin_claim(uid)
    db.document(f"teams/{uid}").update({"gbpBeta": True})

    doc = {
        "userId": uid, "teams": [uid], "sourceUrl": "https://demo-business.example.com",
        "botName": "Demo Business", "companyName": "Demo Business", "status": "ready",
        "paidUser": "growth", "createdAt": now - timedelta(days=30),
        "publishParams": {"platform": "VA"},
        "gbpConnection": {
            "status": "connected", "attemptId": "demo-attempt-1", "accountDocId": "missing-account",
            "googleEmail": "agency-owner@example.com", "accountName": "accounts/111",
            "locationName": "locations/333", "checkedAt": now - timedelta(hours=3),
            "profile": {
                "title": "Demo Business", "address": "", "phone": "+1 801 555 0100",
                "websiteUri": "https://demo-business.example.com/", "primaryCategory": "Marketing agency",
                "serviceAreas": ["Lehi, UT"], "serviceAreaOnly": True, "placeId": PLACE,
                "verified": True, "syncedAt": now - timedelta(hours=3),
            },
        },
        "directoryListings": listing(mode, uid, email, now),
    }
    if mode != "requested":
        doc["dontTrigger"] = True
    db.document(f"bots/{BOT}").set(doc)
    print(f"[seed] bots/{BOT}: directoryListings mode={mode} dontTrigger={doc.get('dontTrigger', False)}")


if __name__ == "__main__":
    main()
