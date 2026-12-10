#!/usr/bin/env python3
"""Seed the Labs drive. Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\labs.py

- The test user's team: gbpBeta false, plus member zz-labs-member on uids.
- The test user and zz-labs-member each have their own gbpBeta false, which
  switching on in Labs must remove so the agency follows the team.
- zz-labs-outsider has gbpBeta false and is on no team: it must stay.
- teams/zz-labs-agency has guest@labs.test as a guest, for the 403 check.
"""

import os
import sys

os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:8080"
os.environ["GOOGLE_CLOUD_PROJECT"] = "ai-templates"

from google.cloud import firestore  # noqa: E402  must import after the emulator env is set

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")


def main():
    owner_team = next(
        (doc for doc in db.collection("teams").where("ownerEmail", "==", "test@adaptify.dev").stream()),
        None,
    )
    if owner_team is None:
        sys.exit("no team for test@adaptify.dev: run the base seed first")
    uid = owner_team.id
    owner_team.reference.update({
        "gbpBeta": False,
        "uids": firestore.ArrayUnion(["zz-labs-member"]),
        "labsChanges": firestore.DELETE_FIELD,
    })
    db.document(f"users/{uid}").set({"gbpBeta": False}, merge=True)
    db.document("users/zz-labs-member").set({"email": "member@labs.test", "gbpBeta": False})
    db.document("users/zz-labs-outsider").set({"email": "outsider@labs.test", "gbpBeta": False})
    db.document("teams/zz-labs-agency").set({
        "owner": "zz-labs-agency",
        "ownerEmail": "agency@labs.test",
        "uids": ["zz-labs-agency"],
        "emails": ["agency@labs.test", "guest@labs.test"],
        "guestRoles": [{"email": "guest@labs.test", "role": "guest", "sitesToAccess": []}],
        "gbpBeta": True,
    })
    print(f"[seed] labs: teams/{uid} gbpBeta=false with member zz-labs-member; own values false; guest team zz-labs-agency")


if __name__ == "__main__":
    main()
