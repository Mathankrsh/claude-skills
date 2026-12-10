#!/usr/bin/env python3
"""Auto-Fix not-showing status: an installed site with two live fixes, one
our last check did not find (lastCheckFailedAt newer than lastVerifiedAt),
and two fixes retired because their pages moved or are gone.
Emulator only, idempotent.

    article-writer-cloud-repo\venv\Scripts\python.exe .claude\skills\verify-adaptify\features\seeds\autofix-not-showing.py

Uses local-test-bot-001: the bridge skips /train_bot for it, so nothing
crawls, compiles or verifies.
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
SITE = "https://dextrousibis.instawp.co"


def main():
    ref = db.document(f"bots/{BOT}")
    if not ref.get().exists:
        sys.exit(f"bots/{BOT} missing: run the base seed first")
    users = list(db.collection("users").where(filter=FieldFilter("email", "==", "test@adaptify.dev")).stream())
    if not users:
        sys.exit("test user missing: run the base seed first")
    db.document(f"users/{users[0].id}").update({"siteAutofixBeta": True})
    now = datetime.datetime.now(datetime.timezone.utc)
    hour = datetime.timedelta(hours=1)
    ref.update({"dontTrigger": True})
    for page in ref.collection("sitePages").stream():
        page.reference.delete()
    pages = ref.collection("sitePages")
    pages.document("ns-home").set({
        "url": f"{SITE}/", "normalizedUrl": SITE, "pageType": "homepage",
        "fixes": {
            "title": {"status": "live", "proposedValue": "Ibis Saddlery | Saddles and Tack Online",
                      "liveAt": now - 48 * hour, "lastVerifiedAt": now - hour},
            "metaDescription": {"status": "live",
                                "proposedValue": "Hand-made saddles, bridles and tack from Ibis Saddlery, "
                                                 "fitted and shipped across the country.",
                                "liveAt": now - 48 * hour, "lastVerifiedAt": now - 24 * hour,
                                "lastCheckFailedAt": now - hour},
        },
    })
    pages.document("ns-moved").set({
        "url": f"{SITE}/old-saddles/", "normalizedUrl": f"{SITE}/old-saddles", "pageType": "other",
        "redirectTarget": f"{SITE}/saddles/",
        "fixes": {"title": {"status": "retired", "retiredReason": "page_moved", "retiredAt": now - hour,
                            "proposedValue": "Western Saddles for Sale | Ibis Saddlery"}},
    })
    pages.document("ns-gone").set({
        "url": f"{SITE}/winter-sale/", "normalizedUrl": f"{SITE}/winter-sale", "pageType": "other",
        "fixes": {"title": {"status": "retired", "retiredReason": "page_gone", "retiredAt": now - hour,
                            "proposedValue": "Winter Sale on Saddles and Tack | Ibis Saddlery"}},
    })
    # The Technical SEO page shows the fixes card under a finished audit.
    with open(os.path.join(os.path.dirname(__file__), "autofix-ga-switch-audit.json"), encoding="utf-8") as f:
        audit = json.load(f)
    audit.update({"status": "done", "startedAt": now - 73 * hour, "finishedAt": now - 72 * hour})
    ref.update({
        "sourceUrl": f"{SITE}/",
        "proposalSiteAudit": audit,
        "siteFixes": {
            "enabled": True, "snippetInstalled": True, "firstAppliedAt": now - 72 * hour,
            "scanStatus": "done", "lastScanAt": now - 72 * hour, "compileStatus": "done",
            "lastCompileAt": now - 48 * hour, "verifyStatus": "done_with_errors",
            "verifyReasons": ["fixes_unverified"], "lastVerifyAt": now - hour,
            "unverifiedTypes": ["metaDescription"], "verifiedTypes": ["title"],
            "lastRetiredAt": now - hour,
        },
    })
    ref.update({"dontTrigger": firestore.DELETE_FIELD})
    print(f"[seed] bots/{BOT}: 2 live fixes (1 not showing), 2 retired (page_moved, page_gone)")


if __name__ == "__main__":
    main()
