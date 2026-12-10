#!/usr/bin/env python3
"""Auto-Fix 500-page scan UI: local-test-bot-001 mid-chain (scanMorePages,
160 pages read) with 500 pages, each holding one draft title fix, so the
"Titles and metadata" group has 500 rows. Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\autofix-500-ui.py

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

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

BOT = "local-test-bot-001"
SITE = "https://dextrousibis.instawp.co"
PAGES = 500


def main():
    ref = db.document(f"bots/{BOT}")
    if not ref.get().exists:
        sys.exit(f"bots/{BOT} missing: run the base seed first")
    now = datetime.datetime.now(datetime.timezone.utc)
    ref.update({"dontTrigger": True})
    for page in ref.collection("sitePages").stream():
        page.reference.delete()
    batch = db.batch()
    for i in range(PAGES):
        path = f"/saddles/model-{i:03d}"
        batch.set(ref.collection("sitePages").document(f"p{i:03d}"), {
            "url": f"{SITE}{path}", "normalizedUrl": f"{SITE}{path}", "pageType": "blog",
            "crawlStatus": "crawled", "lastCrawledAt": now,
            "fixes": {"title": {"status": "draft", "currentValue": f"Model {i}",
                                "proposedValue": f"Saddle model {i:03d} | Ibis Saddlery",
                                "firstProposedAt": now}},
        })
        if i % 400 == 399:
            batch.commit()
            batch = db.batch()
    batch.commit()
    with open(os.path.join(os.path.dirname(__file__), "autofix-ga-switch-audit.json"), encoding="utf-8") as f:
        audit = json.load(f)
    audit.update({"status": "done", "startedAt": now - datetime.timedelta(hours=2),
                  "finishedAt": now - datetime.timedelta(hours=1)})
    ref.update({
        "sourceUrl": f"{SITE}/",
        "proposalSiteAudit": audit,
        "siteFixes": {
            "enabled": True, "snippetInstalled": True, "firstAppliedAt": now - datetime.timedelta(hours=72),
            "scanStatus": "done", "lastScanAt": now - datetime.timedelta(hours=1), "latestScanStartedAt": now,
            "scanMorePages": True, "scanPagesRead": 160, "batchStatus": "in progress", "fixesReady": PAGES,
        },
    })
    ref.update({"dontTrigger": firestore.DELETE_FIELD})
    print(f"[seed] bots/{BOT}: {PAGES} pages with a draft title fix, scanMorePages on, 160 read")


if __name__ == "__main__":
    main()
