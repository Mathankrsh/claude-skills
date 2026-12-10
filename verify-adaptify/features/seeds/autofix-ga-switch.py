#!/usr/bin/env python3
"""Auto-Fix GA switch: a site whose owner has no beta flag, with a finished
audit and no Auto-Fix scan yet. Emulator only, idempotent.

    article-writer-cloud-repo\venv\Scripts\python.exe .claude\skills\verify-adaptify\features\seeds\autofix-ga-switch.py

Uses local-test-bot-001: the bridge skips /train_bot for it, so the scan
request the page writes is recorded and nothing crawls. Prints the test
user's uid on the last line.
"""

import datetime
import json
import os
import sys

os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:8080"
os.environ["GOOGLE_CLOUD_PROJECT"] = "ai-templates"

from google.cloud import firestore  # noqa: E402  must import after the emulator env is set
from google.cloud.firestore_v1.base_query import FieldFilter  # noqa: E402

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

BOT = "local-test-bot-001"
AUDIT = os.path.join(os.path.dirname(__file__), "autofix-ga-switch-audit.json")


def main():
    ref = db.document(f"bots/{BOT}")
    if not ref.get().exists:
        sys.exit(f"bots/{BOT} missing: run the base seed first")
    users = list(db.collection("users").where(filter=FieldFilter("email", "==", "test@adaptify.dev")).stream())
    if not users:
        sys.exit("test user missing: run the base seed first")
    uid = users[0].id
    # No beta flag anywhere: the GA switch alone must show Auto-Fix.
    db.document(f"users/{uid}").update({"siteAutofixBeta": firestore.DELETE_FIELD})
    for team in db.collection("teams").where(filter=FieldFilter("uids", "array_contains", uid)).stream():
        team.reference.update({"siteAutofixBeta": firestore.DELETE_FIELD})

    with open(AUDIT, encoding="utf-8") as f:
        audit = json.load(f)
    now = datetime.datetime.now(datetime.timezone.utc)
    audit.update({"status": "done", "startedAt": now - datetime.timedelta(minutes=5), "finishedAt": now})
    ref.update({"dontTrigger": True})
    ref.update({
        "sourceUrl": "https://dextrousibis.instawp.co/",
        "proposalSiteAudit": audit,
        "siteFixes": firestore.DELETE_FIELD,
    })
    ref.update({"dontTrigger": firestore.DELETE_FIELD})
    print(f"[seed] bots/{BOT} audit done, no Auto-Fix scan, owner without beta")
    print(uid)


def add_draft():
    """The state after a first scan: one page with a draft title fix."""
    ref = db.document(f"bots/{BOT}")
    ref.update({"dontTrigger": True})
    ref.collection("sitePages").document("ga-switch-home").set({
        "url": "https://dextrousibis.instawp.co/",
        "normalizedUrl": "https://dextrousibis.instawp.co/",
        "pageType": "homepage",
        "fixes": {"title": {"status": "draft", "proposedValue": "Ibis Saddlery | Saddles and Tack", "version": 1}},
    })
    ref.update({"siteFixes.scanStatus": "done", "siteFixes.fixesReady": 1, "siteFixes.pagesDiscovered": 1,
                "siteFixes.lastScanAt": firestore.SERVER_TIMESTAMP, "dontTrigger": firestore.DELETE_FIELD})
    print(f"[seed] bots/{BOT} one draft title fix")


if __name__ == "__main__":
    add_draft() if sys.argv[1:] == ["draft"] else main()
