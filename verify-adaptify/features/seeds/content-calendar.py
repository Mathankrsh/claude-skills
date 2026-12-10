#!/usr/bin/env python3
"""Seed calendar keywords on the base bot. Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\content-calendar.py

Writes three keyword docs under bots/local-test-bot-001/keywords, dated from
today on the machine that runs the browser:

  zz-verify-cal-planned    status added, unpinned, next weekday >= today+2  -> "Scheduled"
  zz-verify-cal-pinned     status added, pinnedDate true, the weekday after -> "Manual"
  zz-verify-cal-published  status published, publishDone today              -> "Published"

Dates are stored at 12:00 UTC on the intended local calendar day, so the
calendar's UTC date key equals the local day for any offset under 12 hours.
Re-running resets the docs, including any drag-and-drop pin from a drive.

The bridge skips /enrich-keyword for these writes: local-test-bot-001 is a
local test bot and none of the allowed trigger fields change.
"""

import os
import sys
from datetime import date, datetime, timedelta, timezone

os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:8080"
os.environ["GOOGLE_CLOUD_PROJECT"] = "ai-templates"

from google.cloud import firestore  # noqa: E402  must import after the emulator env is set

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

BOT = "local-test-bot-001"
CLUSTER = "zz verify cluster"


def next_weekday(start: date) -> date:
    d = start
    while d.weekday() >= 5:  # 5 = Saturday, 6 = Sunday
        d += timedelta(days=1)
    return d


def at_noon_utc(d: date) -> datetime:
    return datetime(d.year, d.month, d.day, 12, 0, 0, tzinfo=timezone.utc)


def main():
    if not db.document(f"bots/{BOT}").get().exists:
        sys.exit(f"bots/{BOT} missing: run the base seed first")

    today = date.today()
    planned_day = next_weekday(today + timedelta(days=2))
    pinned_day = next_weekday(planned_day + timedelta(days=1))
    now = datetime.now(timezone.utc)

    base = {
        "topic_cluster": CLUSTER,
        "vol_avg": 100,
        "createdAt": now,
    }
    docs = {
        "zz-verify-cal-planned": {
            **base,
            "keyword": "zz verify planned topic",
            "title": "ZZ Verify Planned Article",
            "status": "added",
            "plannedDate": at_noon_utc(planned_day),
            "pinnedDate": False,
        },
        "zz-verify-cal-pinned": {
            **base,
            "keyword": "zz verify pinned topic",
            "title": "ZZ Verify Pinned Article",
            "status": "added",
            "plannedDate": at_noon_utc(pinned_day),
            "pinnedDate": True,
            "manualPinnedByEmail": "test@adaptify.dev",
        },
        "zz-verify-cal-published": {
            **base,
            "keyword": "zz verify published topic",
            "title": "ZZ Verify Published Article",
            "status": "published",
            "articleDone": at_noon_utc(today),
            "publishDone": at_noon_utc(today),
        },
    }
    for kw_id, data in docs.items():
        db.document(f"bots/{BOT}/keywords/{kw_id}").set(data)
        print(f"[seed] bots/{BOT}/keywords/{kw_id}")
    print(f"[seed] planned={planned_day.isoformat()} pinned={pinned_day.isoformat()} published={today.isoformat()}")


if __name__ == "__main__":
    main()
