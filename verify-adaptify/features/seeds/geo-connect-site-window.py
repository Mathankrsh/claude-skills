#!/usr/bin/env python3
"""Put the base test bot in one GEO "Connect your site" state. Emulator only, idempotent.

    article-writer-cloud-repo\venv\Scripts\python.exe .claude\skills\verify-adaptify\features\seeds\geo-connect-site-window.py <state>

States, all with a Bing tag, bingAddSiteStatus done, and no citation data:
  duda-pending   Duda connected, the tag was never added automatically.
  duda-auto      Duda connected, bingMetaTagAutoInjected is true.
  manual         Webflow, tag not confirmed (the control).

Uses local-test-bot-001: the bridge skips /train_bot for it, so a state
change here does not start the backend GEO re-queue.
"""

import os
import sys

os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:8080"
os.environ["GOOGLE_CLOUD_PROJECT"] = "ai-templates"

from google.cloud import firestore  # noqa: E402  must import after the emulator env is set

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

BOT = "local-test-bot-001"
TAG = '<meta name="msvalidate.01" content="TESTCODE123" />'
DUDA = {"platform": "duda", "apiUsername": "dummy-user", "apiPassword": "dummy-pass", "siteName": "dummysite123"}
STATES = {
    "duda-pending": {"publishParams": DUDA, "bingMetaTagAutoInjected": firestore.DELETE_FIELD},
    "duda-auto": {"publishParams": DUDA, "bingMetaTagAutoInjected": True},
    "manual": {"publishParams": {"platform": "webflow"}, "bingMetaTagAutoInjected": firestore.DELETE_FIELD},
}


def main(state):
    if state not in STATES:
        sys.exit(f"state must be one of {sorted(STATES)}")
    ref = db.document(f"bots/{BOT}")
    if not ref.get().exists:
        sys.exit(f"bots/{BOT} missing: run the base seed first")
    ref.update({"dontTrigger": True})
    ref.update({
        "sourceUrl": "https://www.example-geo-test.com/",
        "searchConsoleVerificationTagsHtml": TAG,
        "bingAddSiteStatus": "done",
        "bingMetaTagAutoInjectedAt": firestore.DELETE_FIELD,
        "runBingAddSite": firestore.DELETE_FIELD,
        **STATES[state],
    })
    ref.update({"dontTrigger": firestore.DELETE_FIELD})
    print(f"[seed] bots/{BOT} geo state={state}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "")
