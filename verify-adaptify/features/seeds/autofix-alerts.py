#!/usr/bin/env python3
"""Seed the Auto-Fix alerts admin page. Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\autofix-alerts.py

Gives the base user the admin role claim, puts Auto-Fix stage fields and three
site pages (live, ready, retired fixes) on the base bot, adds two more sites,
and writes one alert of each kind. Every bot keeps dontTrigger: true, so
/train_bot returns before the alert observer and nothing cascades.
"""

import json
import os
import sys
import urllib.request
from datetime import datetime, timedelta, timezone

os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:8080"
os.environ["GOOGLE_CLOUD_PROJECT"] = "ai-templates"

from google.cloud import firestore  # noqa: E402  must import after the emulator env is set

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

AUTH = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/ai-templates/accounts:update"
BASE_BOT = "local-test-bot-001"
BOT_B = "zz-alerts-site-b"
BOT_C = "zz-alerts-site-c"


def set_admin_claim(uid):
    body = json.dumps({"localId": uid, "customAttributes": json.dumps({"role": "admin"})}).encode()
    req = urllib.request.Request(AUTH, data=body, method="POST", headers={
        "Content-Type": "application/json", "Authorization": "Bearer owner"})
    with urllib.request.urlopen(req) as resp:
        resp.read()
    print(f"[seed] admin claim on uid={uid}")


def alert(bot_id, stage, company, url, uid, **fields):
    now = datetime.now(timezone.utc)
    doc = {
        "botId": bot_id, "stage": stage, "companyName": company, "sourceUrl": url,
        "ownerUserId": uid, "ownerEmail": "test@adaptify.dev", "count": 1, "resolved": False,
        "reasonCodes": [], "unverifiedTypes": [], "firstSeenAt": now - timedelta(hours=5), "lastSeenAt": now,
    }
    doc.update(fields)
    db.document(f"siteFixAlerts/{bot_id}_{stage}").set(doc)


def main():
    base = db.document(f"bots/{BASE_BOT}").get()
    if not base.exists:
        sys.exit(f"bots/{BASE_BOT} missing: run the base seed first")
    uid = base.to_dict().get("userId")
    set_admin_claim(uid)
    now = datetime.now(timezone.utc)

    db.document(f"bots/{BASE_BOT}").update({"dontTrigger": True})
    db.document(f"bots/{BASE_BOT}").update({
        "companyName": "Local Test Site",
        "siteFixes.enabled": True,
        "siteFixes.scanStatus": "error",
        "siteFixes.scanError": "Homepage fetch failed for https://example.com (http_502)",
        "siteFixes.scanStartedAt": now - timedelta(hours=2),
        "siteFixes.generateStatus": "done",
        "siteFixes.compileStatus": "done",
        "siteFixes.lastCompileAt": now - timedelta(days=1),
        "siteFixes.verifyStatus": "done_with_errors",
        "siteFixes.lastVerifyAt": now - timedelta(days=1),
        "siteFixes.unverifiedTypes": ["title", "h1"],
        "proposalSiteAudit.status": "error",
        "proposalSiteAudit.error": "Homepage fetch failed for https://example.com (http_502)",
    })
    pages = {
        "p-home": {"url": "https://example.com/", "fixes": {
            "title": {"status": "live", "currentValue": "Home", "proposedValue": "Example Plumbing | Austin TX"},
            "metaDescription": {"status": "draft", "currentValue": "",
                                "proposedValue": "Licensed plumbers in Austin. Same-day repairs."},
        }},
        "p-about": {"url": "https://example.com/about/", "fixes": {
            "h1": {"status": "live", "currentValue": "", "proposedValue": "About Example Plumbing"},
            "title": {"status": "retired", "retiredReason": "site_has_own", "retiredAt": now,
                      "currentValue": "About", "proposedValue": "About Example Plumbing | Austin"},
        }},
        "p-faq": {"url": "https://example.com/faq/", "fixes": {
            "metaDescription": {"status": "retired", "retiredReason": "no_longer_qualifies", "retiredAt": now,
                                "currentValue": "", "proposedValue": "Answers to common plumbing questions."},
        }},
    }
    for page_id, data in pages.items():
        db.document(f"bots/{BASE_BOT}/sitePages/{page_id}").set({**data, "normalizedUrl": data["url"],
                                                                 "crawlStatus": "crawled", "pageType": "other"})

    for bot_id, name, url in ((BOT_B, "ZZ Alerts Hurting Co", "https://hurting.example.com"),
                              (BOT_C, "ZZ Alerts Setup Co", "https://setup.example.com")):
        db.document(f"bots/{bot_id}").set({
            "dontTrigger": True, "userId": uid, "teams": [uid], "sourceUrl": url, "botName": name,
            "companyName": name, "status": "ready", "createdAt": now,
            "siteFixes": {"enabled": True, "compileStatus": "error", "verifyStatus": "done"},
        })

    alert(BASE_BOT, "scan", "Local Test Site", "https://example.com", uid, statusValue="error",
          side="ours", impact="no_impact", count=2, pipelineStage="crawl",
          reason="Homepage fetch failed for https://example.com (http_502)",
          nextStep="Rescan from the admin page. If it fails again, check this site's crawl logs.")
    alert(BASE_BOT, "audit", "Local Test Site", "https://example.com", uid, statusValue="error",
          side="ours", pipelineStage="crawl",  # written before impact existed
          reason="Homepage fetch failed for https://example.com (http_502)")
    alert(BASE_BOT, "verify_install", "Local Test Site", "https://example.com", uid, statusValue="done_with_errors",
          side="customer", impact="customer_setup", pipelineStage="install", reasonCodes=["script_delayed"],
          nextStep="Ask the customer to fix the script install (see the reason).", resolved=True,
          resolvedBy="auto", resolvedAt=now - timedelta(hours=1))
    alert(BOT_B, "verify_fixes", "ZZ Alerts Hurting Co", "https://hurting.example.com", uid,
          statusValue="done_with_errors", side="ours", impact="hurting_customer", pipelineStage="verify_fixes",
          reasonCodes=["fixes_unverified"], unverifiedTypes=["title", "h1", "metaDescription"],
          reason="rendered checks found unverified fixes: h1, metaDescription, title",
          nextStep="Open a listed page and check the fix types named here. Our script ran there.")
    alert(BOT_B, "compile", "ZZ Alerts Hurting Co", "https://hurting.example.com", uid, statusValue="stuck",
          side="ours", impact="no_impact", pipelineStage="apply", count=3,
          reason="compile in progress for 12 minutes with no progress",
          nextStep="Already restarted once and stuck again. Check this stage's logs for the site.")
    alert(BOT_C, "scan", "ZZ Alerts Setup Co", "https://setup.example.com", uid, statusValue="error",
          side="customer", impact="customer_setup", pipelineStage="crawl",
          reason="Homepage fetch failed for https://setup.example.com (bot_check)",
          nextStep="The site blocks our crawler. Ask the customer to allow our crawler, or wait for a rescan.")
    print("[seed] alerts: 6 (1 resolved), sites: 3")


if __name__ == "__main__":
    main()
