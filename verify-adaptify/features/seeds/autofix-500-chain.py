#!/usr/bin/env python3
"""Auto-Fix 500-page scan: a scan run mid-chain on demo_site, ready for its
next background batch. The queue holds 5 real repurpuzai.com article pages,
the run has read 490 pages, so batch 1 reads 5, finds links, hands off, and
batch 2 reads up to 5 more before the final step. Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\autofix-500-chain.py

Start the chain afterwards with:
    dev\\drive\\fs.py set bots/demo_site '{"siteFixes.batchStatus": "starting"}'
Needs vendor groups llm,web (the batch reads repurpuzai.com and drafts fixes).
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

BOT = "demo_site"
RUN = "r-verify"
SITE = "https://repurpuzai.com"
HOME_HASH = "5ca97524cc338683"
HERE = os.path.dirname(__file__)
WORK = os.path.abspath(os.path.join(HERE, "..", "..", "..", "..", ".."))
QUEUE = [
    ("0b257afafd4008a0", "/articles/automate-content-repurposing-ai"),
    ("0fb6ce9a945bc799", "/articles/saas-content-repurposing-product-demos-webinars"),
    ("0fd519f2d84023af", "/articles/ai-content-repurposing-complete-guide"),
    ("102bd38ec8dc890d", "/articles/real-estate-youtube-content-repurposing"),
]


def main():
    users = list(db.collection("users").where(filter=FieldFilter("email", "==", "test@adaptify.dev")).stream())
    if not users:
        sys.exit("test user missing: run the base seed first")
    now = datetime.datetime.now(datetime.timezone.utc)
    first_finished = now - datetime.timedelta(hours=1)
    ref = db.document(f"bots/{BOT}")
    ref.set({"dontTrigger": True}, merge=True)
    for sub in ("sitePages", "pageEvidence", "siteScan"):
        for snap in ref.collection(sub).stream():
            snap.reference.delete()
    with open(os.path.join(HERE, "autofix-ga-switch-audit.json"), encoding="utf-8") as f:
        audit = json.load(f)
    audit.update({"status": "done", "startedAt": first_finished - datetime.timedelta(minutes=5),
                  "finishedAt": first_finished})
    ref.set({
        "botName": "Demo site (500-page chain)",
        "companyName": "Repurpuz",
        "sourceUrl": f"{SITE}/",
        "userId": users[0].id,
        "proposalSiteAudit": audit,
        "siteFixes": {
            "scanStatus": "done", "lastScanAt": first_finished, "generateStatus": "done",
            "batchRunId": RUN, "scanMorePages": True, "scanPagesRead": 490, "fixesReady": 3,
        },
        "dontTrigger": True,
    })
    queue = [{"normalizedUrl": f"{SITE}{path}", "urlHash": h, "pageType": "blog", "priority": "normal",
              "selectionSource": "sitemap", "selectionRank": 491 + i} for i, (h, path) in enumerate(QUEUE)]
    ref.collection("siteScan").document("current").set({
        "runId": RUN, "status": "running", "queue": queue,
        "seenHashes": sorted([HOME_HASH] + [h for h, _ in QUEUE]),
        "pagesRead": 490, "pagesTried": 490, "pagesSkipped": 0, "fixesReady": 3, "renderModes": {"raw": 490},
        "sitemapRead": True, "batchCount": 3, "batchFailures": 0, "firstFinishedAt": first_finished,
        "startedAt": first_finished,
    })
    with open(os.path.join(WORK, "temp", "autofix-500", "dryrun_grading_inputs.json"), encoding="utf-8") as f:
        inputs_json = f.read()
    ref.collection("siteScan").document("inputs").set({"runId": RUN, "json": inputs_json})
    ref.collection("pageEvidence").document(HOME_HASH).set(
        {"auditRunId": RUN, "url": SITE, "pageType": "home", "links": [], "socialLinks": []})
    ref.update({"dontTrigger": firestore.DELETE_FIELD})
    print(f"[seed] bots/{BOT}: run {RUN} mid-chain, 490 read, {len(queue)} queued, grading inputs "
          f"{len(inputs_json)} bytes")


if __name__ == "__main__":
    main()
