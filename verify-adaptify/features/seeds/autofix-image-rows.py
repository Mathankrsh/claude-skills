#!/usr/bin/env python3
"""Auto-Fix image rows: local-test-bot-001 with 12 pages that share images,
so the review list folds each image into one row. Real image URLs from a
test site, so thumbnails load. Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\autofix-image-rows.py

Layout: a blue-frosting photo missing alt on all 12 pages and missing size
on 6; a pink one missing alt on 12; a pudding photo on 7; one image unique
to page 0. Uses local-test-bot-001: the bridge skips /train_bot for it.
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
SITE = "https://www.magnoliabakery.com"
CDN = "/cdn/shop/files"
BLUE = f"{CDN}/220404_CL_Magnolia_07_IcingMacros_620_900x.jpg?v=1780320418"
PINK = f"{CDN}/220404_CL_Magnolia_07_IcingMacros_634_1_900x.jpg?v=1780320470"
PUDDING = f"{CDN}/Untitled-1_260x265_crop_center.png?v=1755274938"
UNIQUE = f"{CDN}/0e4cc8f3-img_2882-scaled_1280x.jpg?v=17"
ALT = {
    BLUE: "Close-up of smooth, light blue frosting with decorative swirls.",
    PINK: "Close-up of smooth, light pink frosting swirled with a spatula.",
    PUDDING: "A hand holding a cup of banana pudding with layers of pudding and toppings.",
    UNIQUE: "A tray of cupcakes on a bakery counter.",
}
PAGES = 12


def _alt(src, now):
    return {"status": "draft", "imgSrc": src, "imgSelector": f'img[src="{src}"]', "currentValue": None,
            "proposedValue": ALT[src], "confidence": "medium", "textVersion": 3, "firstProposedAt": now}


def main():
    ref = db.document(f"bots/{BOT}")
    if not ref.get().exists:
        sys.exit(f"bots/{BOT} missing: run the base seed first")
    now = datetime.datetime.now(datetime.timezone.utc)
    ref.update({"dontTrigger": True})
    for page in ref.collection("sitePages").stream():
        page.reference.delete()
    entries = 0
    for i in range(PAGES):
        path = f"/products/cake-{i:02d}"
        srcs = [BLUE, PINK] + ([PUDDING] if i < 7 else []) + ([UNIQUE] if i == 0 else [])
        fixes = {"altTexts": [_alt(src, now) for src in srcs]}
        if i < 6:
            fixes["mediaDims"] = [{"status": "draft", "selector": f'img[src="{BLUE}"]', "src": BLUE,
                                   "width": 900, "height": 643, "proposedValue": "900×643", "currentValue": None,
                                   "confidence": "high", "firstProposedAt": now}]
        entries += sum(len(v) for v in fixes.values())
        ref.collection("sitePages").document(f"p{i:02d}").set({
            "url": f"{SITE}{path}", "normalizedUrl": f"{SITE}{path}", "pageType": "page",
            "crawlStatus": "crawled", "lastCrawledAt": now, "fixes": fixes,
        })
    with open(os.path.join(os.path.dirname(__file__), "autofix-ga-switch-audit.json"), encoding="utf-8") as f:
        audit = json.load(f)
    audit.update({"status": "done", "startedAt": now - datetime.timedelta(hours=2),
                  "finishedAt": now - datetime.timedelta(hours=1)})
    ref.update({
        "sourceUrl": f"{SITE}/",
        "proposalSiteAudit": audit,
        "siteFixes": {
            "enabled": True, "snippetInstalled": True, "firstAppliedAt": now - datetime.timedelta(hours=72),
            "scanStatus": "done", "lastScanAt": now - datetime.timedelta(hours=1), "fixesReady": entries,
        },
    })
    ref.update({"dontTrigger": firestore.DELETE_FIELD})
    print(f"[seed] bots/{BOT}: {PAGES} pages, {entries} image fix entries over 4 images")


if __name__ == "__main__":
    main()
