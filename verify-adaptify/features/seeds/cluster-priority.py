#!/usr/bin/env python3
"""Seed the cluster-priority bot. Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\cluster-priority.py

Creates or resets bots/zz-verify-cp-bot, owned by the base seed's user, daily
cadence (autoPublishEvery 1, autoPublishHourUtc 12), with five active clusters
in a fixed manual order:

    1 Water Heater Repair  A  3 planned + 1 pinned
    2 Drain Cleaning       B  2 planned
    3 Leak Detection       C  3 planned
    4 Sump Pump            D  4 undated, article-ready (potential 50/45/40/35)
    5 Gas Line Repair      E  2 planned

That is 10 movable future slots. Every primary keyword is article-ready
(title + searchIntent), so the priority rebuild has no shortfall and never
calls the planner or the keyword vendors. Every keyword doc carries
dontTrigger: true, so /enrich-keyword returns early on every write.

The bot is NOT in LOCAL_TEST_BOT_IDS, so the bridge forwards its /train_bot
events. The first bot write carries dontTrigger: true so /train_bot returns
early (no new-site pipeline). After a pause the second write removes it; the
old doc already has sourceUrl, so it is not a new site.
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
BOT = "zz-verify-cp-bot"

CLUSTERS = [
    ("a", "Water Heater Repair"),
    ("b", "Drain Cleaning"),
    ("c", "Leak Detection"),
    ("d", "Sump Pump"),
    ("e", "Gas Line Repair"),
]

# (cluster letter, n, keyword, days ahead or None, potential, pinned)
CHILDREN = [
    ("a", 1, "water heater repair cost", 1, 45, False),
    ("a", 2, "water heater leaking from bottom", 4, 44, False),
    ("a", 3, "tankless water heater install", 7, 43, False),
    ("a", "pin", "best water heater brands", 5, 42, True),
    ("b", 1, "drain cleaning cost", 2, 41, False),
    ("b", 2, "how to unclog a drain", 8, 40, False),
    ("c", 1, "slab leak detection", 3, 39, False),
    ("c", 2, "leak detection tools", 6, 38, False),
    ("c", 3, "signs of a hidden water leak", 9, 37, False),
    ("d", 1, "sump pump installation", None, 50, False),
    ("d", 2, "sump pump replacement cost", None, 45, False),
    ("d", 3, "sump pump battery backup", None, 40, False),
    ("d", 4, "sump pump maintenance checklist", None, 35, False),
    ("e", 1, "gas line repair cost", 5, 36, False),
    ("e", 2, "gas leak warning signs", 10, 35, False),
]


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
    bot_fields = {
        "userId": uid,
        "teams": [uid],
        "sourceUrl": "https://zz-verify-cp.example.com",
        "botName": "ZZ Verify Cluster Priority",
        "companyName": "ZZ Verify Cluster Priority",
        "status": "ready",
        "paidUser": "growth",
        "autoPublishEvery": 1,
        "autoPublishHourUtc": 12,
    }
    if not bot_ref.get().exists:
        bot_ref.set({**bot_fields, "dontTrigger": True, "createdAt": now})
        time.sleep(3)  # let the bridge cache the created doc before the next write
        bot_ref.update({"dontTrigger": firestore.DELETE_FIELD})
    else:
        bot_ref.update({
            **bot_fields,
            "dontTrigger": firestore.DELETE_FIELD,
            "rescheduleWithPriority": firestore.DELETE_FIELD,
            "rescheduleWithPriorityAttempts": firestore.DELETE_FIELD,
            "isRescheduling": firestore.DELETE_FIELD,
            "lastRescheduledAt": firestore.DELETE_FIELD,
        })

    kw = bot_ref.collection("keywords")
    for index, (letter, name) in enumerate(CLUSTERS):
        kw.document(f"zz-verify-cp-head-{letter}").set({
            "keyword": name,
            "topic_cluster": name,
            "isTopic": True,
            "type": "semrushKeyword",
            "status": "added",
            "addedDone": now,
            "topic_potential": 55,
            "topic_potential_user_override": 10000 - index,
            "clusterPlannedUntil": now + timedelta(days=30),
            "semrushSkipped": True,
            "dontTrigger": True,
            "source": "zz-verify",
        })

    names = dict(CLUSTERS)
    for letter, n, keyword, days, potential, pinned in CHILDREN:
        doc = {
            "keyword": keyword,
            "topic_cluster": names[letter],
            "isTopic": False,
            "type": "semrushKeyword",
            "status": "added",
            "addedDone": now,
            "title": f"A practical guide to {keyword}",
            "searchIntent": "informational",
            "potential": potential,
            "vol_last": 120,
            "difficulty": 20,
            "semrushSkipped": True,
            "dontTrigger": True,
            "source": "zz-verify",
        }
        if days is not None:
            doc["plannedDate"] = noon + timedelta(days=days)
        if pinned:
            doc["pinnedDate"] = True
        kw.document(f"zz-verify-cp-{letter}-{n}").set(doc)

    print(f"[seed] bots/{BOT} for uid={uid}: 5 clusters, {len(CHILDREN)} keywords, 10 movable slots")


if __name__ == "__main__":
    main()
