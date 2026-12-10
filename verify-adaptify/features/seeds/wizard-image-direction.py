#!/usr/bin/env python3
"""Seed the setup wizard at the brand step with ready example images. Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\wizard-image-direction.py [--refs] [--count N]

Writes bots/demo_site owned by the base seed's user (test@adaptify.dev). Every
wizard step before the brand step is done, a ready pick waits behind it, and
three example images are ready with a stored inputs hash, so no image run
starts on its own. --refs also saves two style references. --count sets
imagesRegenerateCount (3 = no updates left).
"""

import os
import sys
from datetime import datetime, timezone

os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:8080"
os.environ["GOOGLE_CLOUD_PROJECT"] = "ai-templates"

from google.cloud import firestore  # noqa: E402  must import after the emulator env is set

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

BASE_BOT = "local-test-bot-001"
BOT = "demo_site"
PICK_ID = "kw-pick"
PICK_KEYWORD = "commercial hvac maintenance austin"
IMG = "https://storage.googleapis.com/ai-templates.appspot.com/temp_images/"
EXAMPLES = [
    IMG + "5a95962f428e4f41a354f5146bfd6b86.jpg",
    IMG + "0bba8788b75448748e2492180dd171a2.jpg",
    IMG + "38285130e632452eb30a3106e5b67312.jpg",
]
REFS = [IMG + "a2771a17dd7246688e2725110dbeea33.jpg", IMG + "38285130e632452eb30a3106e5b67312.jpg"]
LOGO = "https://northstar-hvac.example.com/logo.png"


def inputs_hash(bot: dict) -> str:
    """The backend's images_inputs_hash, so the seeded images count as current."""
    sys.path.insert(0, os.environ.get("BACKEND_DIR", r"I:\Work\worktrees\verify-be"))
    from seo_content.onboarding_preview.state import images_inputs_hash
    return images_inputs_hash(bot)


def main():
    with_refs = "--refs" in sys.argv
    count = int(sys.argv[sys.argv.index("--count") + 1]) if "--count" in sys.argv else 0
    base = db.document(f"bots/{BASE_BOT}").get()
    if not base.exists:
        sys.exit(f"bots/{BASE_BOT} missing: run the base seed first")
    uid = base.to_dict().get("userId")
    now = datetime.now(timezone.utc)
    bot_ref = db.document(f"bots/{BOT}")
    for kw in bot_ref.collection("keywords").stream():
        kw.reference.delete()

    bot = {
        "userId": uid,
        "createdByUserId": uid,
        "teams": [uid],
        "sourceUrl": "https://northstar-hvac.example.com",
        "botName": "Northstar HVAC",
        "companyName": "Northstar HVAC",
        "companyInfo": "Commercial HVAC installation and maintenance for office buildings in Austin, Texas.",
        "status": "ready",
        "createdAt": now,
        "paidUser": "growth",
        "nrArticles": 0,
        "autoPublishEvery": 7,
        "websitePlatform": "wordpress",
        "publishParams": {"platform": "VA"},
        "searchConsoleConnection": {"status": "connected", "matchedProperty": "https://northstar-hvac.example.com/"},
        "logoUrl": LOGO,
        "brandColor": "#1E6FD9",
        "customImagePrompt": "Clean photographic style, real technicians at work.",
        "photoSource": True,
    }
    if with_refs:
        bot["imageStyleReferenceUrls"] = REFS
    bot["setupWizard"] = {
        "goals": {"content": True},
        "startedAt": now,
        "keywordSource": "smart",
        "articlePreview": {
            "optedInAt": now,
            "status": "ready",
            "article": {
                "keyword": PICK_KEYWORD,
                "title": "Commercial HVAC Maintenance in Austin: A Facility Manager's Checklist",
                "selectedKeywordId": PICK_ID,
                "cluster": "commercial hvac maintenance",
            },
            "imagesStatus": "ready",
            "imagesRequestId": "seed-images",
            "imagesRequestedAt": now,
            "imagesRegenerateCount": count,
            "imagesInputsHash": inputs_hash(bot),
            "images": [{"url": u, "alt": f"Example image {i + 1}"} for i, u in enumerate(EXAMPLES)],
        },
    }
    bot_ref.set(bot)
    bot_ref.collection("keywords").document(PICK_ID).set({
        "keyword": PICK_KEYWORD,
        "status": "added",
        "onboardingPick": True,
        "isTopic": True,
        "topic_cluster": "commercial hvac maintenance",
        "listedAsKeyword": True,
        "createdAt": now,
    })
    print(f"[seed] bots/{BOT} at the brand step refs={with_refs} imagesRegenerateCount={count}")


if __name__ == "__main__":
    main()
