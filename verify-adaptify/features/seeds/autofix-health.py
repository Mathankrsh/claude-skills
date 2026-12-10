#!/usr/bin/env python3
"""Seed the Auto-Fix health monitor. Emulator only, idempotent.

    article-writer-cloud-repo\venv\Scripts\python.exe .claude\skills\verify-adaptify\features\seeds\autofix-health.py

Gives the base user the admin role claim and writes four site bots, one per
queue. Each bot is written with a plain set, so the bridge delivers
/train_bot and the real backend hook computes siteFixHealth for it. Nothing
is "starting", so no scan, compile or verify runs. Also one ticket on a cause.

  zz-health-ours      plugin site, fixes do not show where our script ran (Our bugs)
  zz-health-customer  scan blocked by a 403 firewall (Customer action)
  zz-health-unsure    plugin site, homepage could not be read for the install check (Can't tell)
  zz-health-ok        clean (Healthy)
"""

import datetime
import json
import os
import sys
import urllib.request

os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:8080"
os.environ["GOOGLE_CLOUD_PROJECT"] = "ai-templates"

from google.cloud import firestore  # noqa: E402  must import after the emulator env is set

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

BASE_BOT = "local-test-bot-001"
NOW = datetime.datetime.now(datetime.timezone.utc)
AGO = NOW - datetime.timedelta(hours=2)
PLUGIN = {"publishParams": {"platform": "wordpress"}, "pluginStatus": {"active": True, "version": "1.5.16"}}


def set_admin_claim(uid):
    body = json.dumps({"localId": uid, "customAttributes": json.dumps({"role": "admin"})}).encode()
    req = urllib.request.Request(
        "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/ai-templates/accounts:update",
        data=body, headers={"Content-Type": "application/json", "Authorization": "Bearer owner"}, method="POST")
    urllib.request.urlopen(req, timeout=10).read()
    print(f"[seed] admin claim on uid={uid}")


def site_fixes(**extra):
    sf = {"enabled": True, "scanStatus": "done", "lastScanAt": AGO, "generateStatus": "done",
          "lastGeneratedAt": AGO, "compileStatus": "done", "lastCompileAt": AGO, "verifyStatus": "done",
          "verifyReasons": [], "lastVerifyAt": AGO, "verifiedTypes": ["title"], "snippetInstalled": True,
          "fixesLive": 5, "fixesReady": 2}
    sf.update(extra)
    return sf


def main():
    base = db.document(f"bots/{BASE_BOT}").get()
    if not base.exists:
        sys.exit(f"bots/{BASE_BOT} missing: run the base seed first")
    uid = base.to_dict().get("userId")
    set_admin_claim(uid)
    bots = {
        "zz-health-ours": {"companyName": "ZZ Health Ours", "sourceUrl": "https://ours.example.com", **PLUGIN,
                           "siteFixes": site_fixes(
                               verifyStatus="done_with_errors", verifyReasons=["fixes_unverified"],
                               unverifiedTypes=["alt"], unverifiedTypesScriptRan=["alt"],
                               evidence={"show": {"types": {"alt": {
                                   "page": "https://ours.example.com/blog/post", "expected": "A red barn at dusk",
                                   "mode": "chrome", "scriptRan": True}}, "pagesRead": 3, "pagesPicked": 4}})},
        "zz-health-customer": {"companyName": "ZZ Health Customer", "sourceUrl": "https://cust.example.com",
                               "siteFixes": site_fixes(
                                   scanStatus="error", scanBlockedReason="http_403",
                                   scanError="Homepage fetch failed for https://cust.example.com (http_403)",
                                   evidence={"read": {"reason": "http_403", "directStatus": 403, "lastTier": "chrome",
                                                      "directFinalUrl": "https://cust.example.com/",
                                                      "directSnippet": "Access denied. Sucuri Website Firewall"}})},
        "zz-health-unsure": {"companyName": "ZZ Health Unsure", "sourceUrl": "https://unsure.example.com", **PLUGIN,
                             "siteFixes": site_fixes(
                                 verifyStatus="done_with_errors", lastReverifyAt=NOW,
                                 verifyReasons=["not_installed", "install_check_failed"], snippetInstalled=False,
                                 snippetCheckError="bot_check",
                                 evidence={"install": {"homepageStatus": 202, "tier": "direct",
                                                       "checkError": "bot_check"}})},
        "zz-health-ok": {"companyName": "ZZ Health Ok", "sourceUrl": "https://ok.example.com",
                         "siteFixes": site_fixes()},
    }
    for bot_id, data in bots.items():
        db.document(f"siteFixHealth/{bot_id}").delete()
        site_fixes_data = data.pop("siteFixes")
        # Created quietly first: a brand-new bot would run the new-site flow,
        # which fails DNS on these made-up domains and marks the site deleted.
        ref = db.document(f"bots/{bot_id}")
        ref.set({"userId": uid, "dontTrigger": True, **data})
        # Then a normal update: /train_bot sees the Auto-Fix fields change and
        # the health hook computes siteFixHealth.
        ref.update({"dontTrigger": firestore.DELETE_FIELD, "siteFixes": site_fixes_data})
        print(f"[seed] bots/{bot_id}")
    db.document("siteFixCauses/show.not_showing").set(
        {"ticketUrl": "https://example.com/ticket/alt-not-showing", "updatedAt": NOW, "updatedBy": uid})
    print("[seed] siteFixCauses/show.not_showing ticket")


if __name__ == "__main__":
    main()
