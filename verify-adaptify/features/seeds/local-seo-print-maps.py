#!/usr/bin/env python3
"""Seed the Local SEO PDF print-map drive. Emulator only, idempotent.

    article-writer-cloud-repo\\venv\\Scripts\\python.exe .claude\\skills\\verify-adaptify\\features\\seeds\\local-seo-print-maps.py <backend checkout>

Runs the local-ai-answers seed (bots/zz-verify-ai-answers-bot: report on,
profile linked, "electrician" with 2 scans, "emergency electrician" and
"panel upgrade" with 1 each). Then picks the scans the PDF shows with the
backend's own report_scans, and stores a print_map on every one except
"panel upgrade", which must stay a plain grid. The print_map URLs are on the
real Firebase Storage path; the recipe serves each one with a Stadia static
image of the same centre and zoom, listed in print-maps.json next to this file.
"""

import json
import runpy
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
backend = Path(sys.argv[1]).resolve()
sys.path.insert(0, str(backend))

runpy.run_path(str(HERE / "local-ai-answers.py"), run_name="__main__")

from google.cloud import firestore  # noqa: E402

from seo_local.print_map_image import FOLDER, IMAGE_SIZE, map_view, report_scans, stadia_params  # noqa: E402

db = firestore.Client(project="ai-templates")
if getattr(db, "_emulator_host", None) != "127.0.0.1:8080":
    sys.exit("refusing: client is not bound to the emulator")

BOT = "zz-verify-ai-answers-bot"
bot_ref = db.document(f"bots/{BOT}")
scans = [(snap.id, snap.to_dict()) for snap in bot_ref.collection("analyticsLocal").stream()]
shown = report_scans(scans, bot_ref.get().to_dict())
print("[seed] PDF shows", [scan_id for scan_id, _ in shown])

served = {}
for scan_id, scan in shown:
    if scan["keyword"] == "panel upgrade":
        continue
    view = map_view(scan["heatmap_data"])
    url = (
        "https://firebasestorage.googleapis.com/v0/b/demo-verify.appspot.com/o/"
        f"{FOLDER}%2F{BOT}%2F{scan_id}.png?alt=media&token=verify"
    )
    params = stadia_params(view)
    served[url] = (
        "https://tiles.stadiamaps.com/static/alidade_bright.png?"
        + "&".join(f"{k}={v}" for k, v in params.items() if k != "manual_attribution")
    )
    bot_ref.collection("analyticsLocal").document(scan_id).update(
        {"print_map": {"url": url, "center": view["center"], "zoom": view["zoom"], "width": IMAGE_SIZE, "height": IMAGE_SIZE}}
    )
(HERE / "print-maps.json").write_text(json.dumps(served, indent=2))
print(f"[seed] print maps on {len(served)} scans")
