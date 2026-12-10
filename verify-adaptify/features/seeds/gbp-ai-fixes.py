#!/usr/bin/env python3
"""Seed the GBP AI fixes drive: the Local SEO site, plus an optional drafting
run in progress. Emulator only, idempotent.

    python gbp-ai-fixes.py            # site only, no drafting run
    python gbp-ai-fixes.py running    # gbpConnection.drafting started now
    python gbp-ai-fixes.py stuck      # started 6 minutes ago (timed out)

The drafts themselves live in a backend-only doc that the browser reaches
through GET /gbp/insights, so the recipe answers that call; this seed only
sets the bot-doc signal the page listens to.
"""

import os
import runpy
import sys
from datetime import datetime, timedelta, timezone

os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:8080"
os.environ["GOOGLE_CLOUD_PROJECT"] = "ai-templates"

from google.cloud import firestore  # noqa: E402  must import after the emulator env is set

HERE = os.path.dirname(os.path.abspath(__file__))
mode = sys.argv[1] if len(sys.argv) > 1 else "none"
if mode == "none":
    runpy.run_path(os.path.join(HERE, "local-seo-redesign.py"), run_name="__main__")

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

bot_ref = db.document("bots/zz-verify-gbp-bot")
now = datetime.now(timezone.utc)
if mode == "none":
    bot_ref.update({"gbpConnection.drafting": firestore.DELETE_FIELD, "gbpConnection.draftsAt": firestore.DELETE_FIELD})
else:
    started = now if mode == "running" else now - timedelta(minutes=6)
    bot_ref.update({
        "gbpConnection.drafting": {"startedAt": started, "reviews": 1, "profile": ["services"]},
        "gbpConnection.draftsAt": firestore.DELETE_FIELD,
    })
print(f"gbp-ai-fixes seed: drafting={mode}")
