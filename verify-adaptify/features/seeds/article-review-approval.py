#!/usr/bin/env python3
"""Seed two written, reviewable articles. Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\article-review-approval.py

Creates or resets bots/zz-verify-ar-bot, owned by the base seed's user, with
both approval gates on (publishParams.approvalRequiredAgency and
approvalRequiredWhitelabel). It holds two written articles, each a keyword doc
plus a finished writeArticleChain conversation, so no LLM writing runs:

    zz-verify-ar-kw-1 / zz-verify-ar-article-1  no approvals yet
    zz-verify-ar-kw-2 / zz-verify-ar-article-2  agency already approved (pinned by approval)

The bot and keyword docs carry dontTrigger: true, so /train_bot and
/enrich-keyword return early. The conversations do NOT carry dontTrigger:
/ask_bot must run to copy the client's decision onto the keyword. They carry
acknowledged and finished, so /ask_bot never starts the writing chain.

A rerun resets the conversations first. That fires /ask_bot once per article
(customerApproval goes away), which writes customerApprovalStatus "" on the
keyword, so the keyword reset waits a few seconds and runs after it.
"""

import os
import sys
import time
from datetime import datetime, timedelta, timezone

os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:8080"
os.environ["GOOGLE_CLOUD_PROJECT"] = "ai-templates"

from google.cloud import firestore  # noqa: E402  must import after the emulator env is set

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

BASE_BOT = "local-test-bot-001"
BOT = "zz-verify-ar-bot"

ARTICLES = [
    {
        "n": 1,
        "keyword": "roof repair cost guide",
        "title": "How Much Does Roof Repair Cost?",
        "agency_approved": False,
        "days": 3,
    },
    {
        "n": 2,
        "keyword": "gutter cleaning checklist",
        "title": "The Complete Gutter Cleaning Checklist",
        "agency_approved": True,
        "days": 6,
    },
]


def article_markdown(title, keyword):
    return (
        f"# {title}\n\n"
        f"This verification article covers {keyword} for homeowners.\n\n"
        "## What to check first\n\n"
        "Start with a visual inspection and note anything that looks worn or damaged.\n\n"
        "## When to call a professional\n\n"
        "Call a licensed contractor when the job needs ladders, permits or special tools.\n"
    )


def main():
    base = db.document(f"bots/{BASE_BOT}").get()
    if not base.exists:
        sys.exit(f"bots/{BASE_BOT} missing: run the base seed first")
    uid = base.to_dict().get("userId")
    if not uid:
        sys.exit(f"bots/{BASE_BOT} has no userId")

    now = datetime.now(timezone.utc)
    noon = now.replace(hour=12, minute=0, second=0, microsecond=0)
    bot_ref = db.document(f"bots/{BOT}")
    rerun = bot_ref.get().exists
    bot_ref.set({
        "dontTrigger": True,
        "userId": uid,
        "teams": [uid],
        "sourceUrl": "https://zz-verify-review.example.com",
        "botName": "ZZ Verify Review",
        "companyName": "ZZ Verify Review",
        "status": "ready",
        "paidUser": "growth",
        "createdAt": now,
        "autoPublishEvery": 7,
        "publishParams": {
            "platform": "VA",
            "approvalRequiredAgency": True,
            "approvalRequiredWhitelabel": True,
        },
    })

    for a in ARTICLES:
        kw_id = f"zz-verify-ar-kw-{a['n']}"
        article_id = f"zz-verify-ar-article-{a['n']}"
        bot_ref.collection("conversations").document(article_id).set({
            "langchain_type": "writeArticleChain",
            "keyword": a["keyword"],
            "keywordId": kw_id,
            "keywordDocId": kw_id,
            "title": a["title"],
            "botId": BOT,
            "status": "done",
            "messages": {
                "0": {
                    "text": article_markdown(a["title"], a["keyword"]),
                    "datetime": now - timedelta(hours=2),
                    "status": "done",
                    "sources": [],
                }
            },
            "acknowledged": now - timedelta(hours=3),
            "finished": now - timedelta(hours=2),
            "articleCheckActionNeeded": False,
        })

    if rerun:
        time.sleep(6)  # let /ask_bot finish its reset write on the keywords first

    for a in ARTICLES:
        kw_id = f"zz-verify-ar-kw-{a['n']}"
        doc = {
            "keyword": a["keyword"],
            "title": a["title"],
            "isTopic": False,
            "type": "semrushKeyword",
            "status": "written",
            "articleId": f"zz-verify-ar-article-{a['n']}",
            "articleDone": now - timedelta(hours=2),
            "addedDone": now - timedelta(days=7),
            "plannedDate": noon + timedelta(days=a["days"]),
            "potential": 40,
            "semrushSkipped": True,
            "dontTrigger": True,
            "source": "zz-verify",
        }
        if a["agency_approved"]:
            doc.update({
                "agencyApprovalStatus": "Approved",
                "agencyApprovalTimestamp": now - timedelta(hours=1),
                "pinnedDate": True,
                "pinnedByApproval": True,
            })
        bot_ref.collection("keywords").document(kw_id).set(doc)

    print(f"[seed] bots/{BOT} for uid={uid}: 2 written articles, both approval gates on")


if __name__ == "__main__":
    main()
