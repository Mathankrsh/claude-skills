#!/usr/bin/env python3
"""Seed the Local SEO polish drive. Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\local-seo-polish.py

Runs seeds/local-seo-alex-design.py first (bot zz-verify-gbp-bot), then adds:
- a logo and three photos on gbpConnection.profile (logoUrl, photoUrls);
- headerImage on the posted keyword zz-verify-gbp-kw-1; the failed one keeps none;
- 10 competitors on the newest "emergency roof repair" run, all above our
  12.9, so our row is 11th and reads "11+";
- competitors on the older "emergency roof repair" run that put our 16.8 4th.
Images are https links on picsum.photos, so the drive's browser loads them.
"""

import os
import runpy
import sys

os.environ["FIRESTORE_EMULATOR_HOST"] = "127.0.0.1:8080"
os.environ["GOOGLE_CLOUD_PROJECT"] = "ai-templates"

from google.cloud import firestore  # noqa: E402  must import after the emulator env is set

HERE = os.path.dirname(os.path.abspath(__file__))
runpy.run_path(os.path.join(HERE, "local-seo-alex-design.py"), run_name="__main__")

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

BOT = "zz-verify-gbp-bot"
bot_ref = db.document(f"bots/{BOT}")
runs = bot_ref.collection("analyticsLocal")

LOGO = "https://picsum.photos/id/1062/160/160"
PHOTOS = [
    "https://picsum.photos/id/1031/800/600",
    "https://picsum.photos/id/1040/600/600",
    "https://picsum.photos/id/1048/600/600",
]
HEADER_IMAGE = "https://picsum.photos/id/1067/800/450"


def competitor(pid, title, rating, reviews, avg):
    return {"place_id": pid, "cid": pid, "title": title, "rating": rating, "reviews": reviews,
            "category": "Roofing contractor", "averageRank": avg, "appearances": 40}


TEN = [
    competitor("c1", "Summit Roofing Co", 4.9, 212, 2.9),
    competitor("c2", "Wasatch Roof Pros", 4.8, 96, 4.6),
    competitor("c3", "Jordan Valley Roofing", 4.7, 61, 7.3),
    competitor("c4", "Peak Exteriors", 4.6, 18, 8.0),
    competitor("c5", "Riverton Roof Repair", 4.4, 33, 8.7),
    competitor("c6", "Bluffdale Roofing", 4.3, 12, 9.5),
    competitor("c7", "South Valley Roofers", 4.5, 40, 10.1),
    competitor("c8", "Herriman Home Exteriors", 4.2, 27, 10.8),
    competitor("c9", "Draper Roof Works", 4.6, 55, 11.6),
    competitor("c10", "Copperton Roofing", 4.1, 9, 12.4),
]
OLDER = [
    competitor("c1", "Summit Roofing Co", 4.9, 212, 3.4),
    competitor("c2", "Wasatch Roof Pros", 4.8, 96, 5.1),
    competitor("c3", "Jordan Valley Roofing", 4.7, 61, 7.8),
    competitor("c4", "Peak Exteriors", 4.6, 18, 17.5),
    competitor("c5", "Riverton Roof Repair", 4.4, 33, 18.2),
    competitor("c6", "Bluffdale Roofing", 4.3, 12, 19.0),
]

runs.document("zz-verify-heatmap-emergency-2").update({"competitors": TEN})
runs.document("zz-verify-heatmap-emergency-1").update({"competitors": OLDER})
bot_ref.update({
    "gbpConnection.profile.logoUrl": LOGO,
    "gbpConnection.profile.photoUrls": PHOTOS,
})
bot_ref.collection("keywords").document("zz-verify-gbp-kw-1").update({"headerImage": HEADER_IMAGE})
print(f"[seed] bots/{BOT}: logo + 3 photos, headerImage on kw-1, 10 competitors on emergency-2, 6 on emergency-1")
