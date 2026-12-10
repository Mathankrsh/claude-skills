#!/usr/bin/env python3
"""Seed three sites for the Domain Rating block. Emulator only, idempotent.

    article-writer-cloud-repo\venv\Scripts\python.exe .claude\skills\verify-adaptify\features\seeds\domain-rating.py

zz-verify-dr-up rose 40 to 45, zz-verify-dr-down fell 45 to 40, zz-verify-dr-first has one
month only. zz-verify-dr-up also has Search Console analytics for every client stat
block, the fullest PDF page. Every history is status done, so the dashboard does not start a paid backfill.
"""

import math
import os
import random
import sys
from datetime import datetime, timedelta, timezone

os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:8080"
os.environ["GOOGLE_CLOUD_PROJECT"] = "ai-templates"

from google.cloud import firestore  # noqa: E402  must import after the emulator env is set

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

ANALYTICS_NOW = datetime.now(timezone.utc)
DAYS = 120
random.seed(7)


def series(start, end, wobble=0.0, integer=True):
    out = {}
    for i in range(DAYS):
        day = (ANALYTICS_NOW - timedelta(days=DAYS - 1 - i)).strftime("%Y-%m-%d")
        base = start + (end - start) * (i / (DAYS - 1))
        value = base * (1 + wobble * math.sin(i / 6.0) + random.uniform(-wobble, wobble) / 2)
        out[day] = int(round(value)) if integer else round(value, 2)
    return out


PAGES = ["/", "/services/web-design", "/services/seo", "/blog/local-seo-checklist", "/blog/website-redesign-cost",
         "/blog/google-business-profile-tips", "/case-studies", "/blog/core-web-vitals-guide", "/about", "/contact"]
QUERIES = ["abstract agency", "web design agency", "seo agency near me", "local seo checklist", "website redesign cost",
           "google business profile tips", "core web vitals", "small business website design", "seo services pricing",
           "content marketing agency", "how to rank on google maps", "website speed optimization"]


def rows(keys, scale):
    return [{"keys": [k], "clicks": int(scale * 40 / (i + 1)), "impressions": int(scale * 900 / (i + 1)),
             "ctr": round(0.045 / (1 + i * 0.1), 4), "position": round(3 + i * 2.4, 1)} for i, k in enumerate(keys)]


published = series(140, 212)
page_doc = {
    "sample": True,
    "type": "google_search_console",
    "dimensions": ["page"],
    "days": 30,
    "start_days_ago": 0,
    "date": ANALYTICS_NOW,
    "total_published_count": published[max(published)],
    "total_published_count_dct": published,
    "matched_page_unique_count_dct": series(62, 118, 0.03),
    "matched_page_unique_count_top_10": series(14, 31, 0.05),
    "nr_impressions_dct": series(18200, 31400, 0.08),
    "nr_clicks_dct": series(410, 760, 0.1),
    "articles_scheduled": 24,
    "keywords_in_plan": 186,
    "keyword_coverage": 0.38,
    "rows": rows(["https://abstractagency.com" + p for p in PAGES], 10),
}
query_doc = {
    "sample": True,
    "type": "google_search_console",
    "dimensions": ["query"],
    "days": 30,
    "start_days_ago": 0,
    "date": ANALYTICS_NOW,
    "total_published_count": page_doc["total_published_count"],
    "matched_keywords_unique_count_dct": series(96, 171, 0.04),
    "rows": rows(QUERIES, 6),
}


MONTHS = ["2025-11", "2025-12", "2026-01", "2026-02", "2026-03", "2026-04", "2026-05",
          "2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]
SITES = {
    "zz-verify-dr-up": [40, 40, 41, 41, 42, 42, 42, 43, 43, 44, 44, 45, 45],
    "zz-verify-dr-down": [45, 45, 44, 44, 43, 43, 42, 42, 41, 41, 40, 40, 40],
    "zz-verify-dr-first": [31],
    "zz-verify-dr-up-default": [40, 41, 42, 43, 44, 45],
}
# The client switch is off by default. The agency turned it on for these sites.
SWITCH_ON = {"zz-verify-dr-up", "zz-verify-dr-down"}


def main():
    uid = (db.document("bots/local-test-bot-001").get().to_dict() or {}).get("userId")
    if not uid:
        sys.exit("bots/local-test-bot-001 missing: run the base seed first")
    now = datetime.now(timezone.utc)
    for bot, drs in SITES.items():
        months = MONTHS[-len(drs):]
        ref = db.document(f"bots/{bot}")
        ref.set({
            "dontTrigger": True,
            "userId": uid,
            "teams": [uid],
            "sourceUrl": f"https://{bot}.example.com",
            "botName": bot,
            "companyName": bot,
            "status": "ready",
            "paidUser": "growth",
            "createdAt": datetime(2025, 11, 10, tzinfo=timezone.utc),
            "websitePlatform": "other",
            "publishParams": {"platform": "VA", "approvalRequiredAgency": False},
            "reportParams": {"clientPortalEnabled": True, **({"menuParams": {"domainRating": True}} if bot in SWITCH_ON else {})},
            "domainRatingHistory": {
                "tracking": True, "status": "done", "source": "ahrefs", "baselineMonth": months[0],
                "points": [{"month": m, "dr": float(v)} for m, v in zip(months, drs)],
                "backfilledAt": now, "updatedAt": now,
            },
        })
        if bot in ("zz-verify-dr-up", "zz-verify-dr-down"):
            # A data-rich site: Articles Scheduled plus every client stat block, the PDF's fullest page.
            ref.update({"searchConsoleConnection": {"status": "connected", "matchedProperty": f"https://{bot}.example.com/"}})
            for doc_id, data in {"sample-page": page_doc, "sample-query": query_doc}.items():
                ref.collection("analytics").document(doc_id).set(data)
        ref.update({"dontTrigger": firestore.DELETE_FIELD})
        print(f"[seed] bots/{bot} points={len(drs)}")


main()
