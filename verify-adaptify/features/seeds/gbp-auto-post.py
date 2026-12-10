#!/usr/bin/env python3
"""Seed a site with a linked Google Business Profile and two auto-post results.
Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\gbp-auto-post.py

Creates or resets bots/zz-verify-gbp-bot, owned by the base seed's user, with
gbpConnection connected, gbpAutoPost on and lastPostAt set, plus the agency's
Google account in gbpAccounts so the settings modal lists it. Turns gbpBeta on
for the base user's team. Two published articles:
    zz-verify-gbp-kw-1  gbpPost posted, with a Google link
    zz-verify-gbp-kw-2  gbpPost failed with account_revoked (reconnect)
The bot and keyword docs carry dontTrigger: true, so /train_bot and
/enrich-keyword return early and nothing calls Google or an LLM.
"""

import os
import sys
from datetime import datetime, timedelta, timezone

os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:8080"
os.environ["GOOGLE_CLOUD_PROJECT"] = "ai-templates"

from google.cloud import firestore  # noqa: E402  must import after the emulator env is set

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

BASE_BOT = "local-test-bot-001"
BOT = "zz-verify-gbp-bot"
SUB = "verify-google-sub-1"
ARTICLES = [
    {"n": 1, "keyword": "roof repair cost guide", "title": "How Much Does Roof Repair Cost?",
     "gbpPost": "posted"},
    {"n": 2, "keyword": "gutter cleaning checklist", "title": "The Complete Gutter Cleaning Checklist",
     "gbpPost": "failed"},
]


def main():
    base = db.document(f"bots/{BASE_BOT}").get()
    if not base.exists:
        sys.exit(f"bots/{BASE_BOT} missing: run the base seed first")
    uid = base.to_dict().get("userId")
    now = datetime.now(timezone.utc)

    db.document(f"teams/{uid}").update({"gbpBeta": True})
    db.document(f"gbpAccounts/{uid}_{SUB}").set({
        "ownerId": uid,
        "googleSub": SUB,
        "googleEmail": "agency-owner@example.com",
        "status": "active",
        "connectedAt": now - timedelta(days=1),
    })

    bot_ref = db.document(f"bots/{BOT}")
    bot_ref.set({
        "dontTrigger": True,
        "userId": uid,
        "teams": [uid],
        "sourceUrl": "https://zz-verify-gbp.example.com",
        "botName": "ZZ Verify Roofing",
        "companyName": "ZZ Verify Roofing",
        "status": "ready",
        "paidUser": "growth",
        "createdAt": now - timedelta(days=30),
        "publishParams": {"platform": "VA"},
        "gbpConnection": {
            "status": "connected",
            "attemptId": "verify-attempt-1",
            "accountDocId": f"{uid}_{SUB}",
            "googleEmail": "agency-owner@example.com",
            "accountName": "accounts/111",
            "locationName": "locations/222",
            "gbpAutoPost": True,
            "lastPostAt": now - timedelta(hours=2),
            "checkedAt": now - timedelta(hours=3),
            "profile": {
                "title": "ZZ Verify Roofing",
                "address": "12 Main St, Charlotte, NC 28202",
                "phone": "(704) 555-0100",
                "websiteUri": "https://zz-verify-gbp.example.com/",
                "primaryCategory": "Roofing contractor",
                "regularHours": [
                    {"openDay": d, "openTime": {"hours": 8}, "closeTime": {"hours": 17}, "closeDay": d}
                    for d in ("MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY")
                ],
                "mapsUri": "https://maps.google.com/?cid=1",
                "placeId": "verify-place-1",
                "verified": True,
                "syncedAt": now - timedelta(hours=3),
            },
        },
    })

    for a in ARTICLES:
        kw_id = f"zz-verify-gbp-kw-{a['n']}"
        article_id = f"zz-verify-gbp-article-{a['n']}"
        link = f"https://zz-verify-gbp.example.com/blog/{kw_id}/"
        bot_ref.collection("conversations").document(article_id).set({
            "langchain_type": "writeArticleChain",
            "keyword": a["keyword"],
            "keywordId": kw_id,
            "keywordDocId": kw_id,
            "title": a["title"],
            "botId": BOT,
            "status": "done",
            "messages": {"0": {
                "text": f"# {a['title']}\n\nA verification article about {a['keyword']}.\n",
                "datetime": now - timedelta(days=1), "status": "done", "sources": [],
            }},
            "acknowledged": now - timedelta(days=1),
            "finished": now - timedelta(days=1),
            "publish": {"done": now - timedelta(hours=3), "publishLink": link, "platform": "VA"},
            "articleCheckActionNeeded": False,
        })
        if a["gbpPost"] == "posted":
            gbp_post = {
                "status": "posted",
                "postName": "accounts/111/locations/222/localPosts/333",
                "googleState": "LIVE",
                "searchUrl": "https://local.google.com/place?id=verify&use=posts",
                "locationName": "locations/222",
                "startedAt": now - timedelta(hours=3),
                "postedAt": now - timedelta(hours=2),
            }
        else:
            gbp_post = {
                "status": "failed",
                "errorCode": "account_revoked",
                "locationName": "locations/222",
                "startedAt": now - timedelta(hours=3),
                "failedAt": now - timedelta(hours=3),
            }
        bot_ref.collection("keywords").document(kw_id).set({
            "keyword": a["keyword"],
            "title": a["title"],
            "isTopic": False,
            "type": "semrushKeyword",
            "status": "published",
            "articleId": article_id,
            "articleDone": now - timedelta(days=1),
            "addedDone": now - timedelta(days=7),
            "publishDone": now - timedelta(hours=3),
            "publishLink": link,
            "plannedDate": now - timedelta(hours=3),
            "potential": 40,
            "semrushSkipped": True,
            "dontTrigger": True,
            "source": "zz-verify",
            "gbpPost": gbp_post,
        })

    print(f"[seed] bots/{BOT} for uid={uid}: GBP connected, auto-post on, kw-1 posted, kw-2 failed")


if __name__ == "__main__":
    main()
