#!/usr/bin/env python3
"""Seed a user whose email already has a live subscription. Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\blocked-team-invite.py

Creates users/zz-verify-paid-agency-owner with email owner@paid-agency.test
and subscriptionStatus "active". The add_team_member trigger blocks a team
invite to that email without calling Stripe, because subscriptionStatus is
checked first. Runs before the bridge starts, so no user trigger fires.
"""

import os
import sys

os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:8080"
os.environ["GOOGLE_CLOUD_PROJECT"] = "ai-templates"

from google.cloud import firestore  # noqa: E402  must import after the emulator env is set

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

PAID_UID = "zz-verify-paid-agency-owner"
PAID_EMAIL = "owner@paid-agency.test"


def main():
    db.document(f"users/{PAID_UID}").set({
        "email": PAID_EMAIL,
        "subscriptionStatus": "active",
        "paidUser": "pro",
        "is_agency": True,
        "is_agency_check_email_used": True,
        "is_agency_check_site_used": "https://paid-agency.test",
    })
    print(f"[seed] users/{PAID_UID} email={PAID_EMAIL} subscriptionStatus=active")


if __name__ == "__main__":
    main()
