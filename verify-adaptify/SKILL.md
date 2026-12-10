---
name: verify-adaptify
description: Drive the Adaptify product on the local stack (Firestore emulator, trigger bridge, backend, Next.js frontend) the way a user does, with every paid or outbound call gated, and capture evidence. Use to prove a frontend or trigger-chain change works end to end, or when /verify picks the emulator E2E check.
---

# Verify Adaptify

Run the real backend and frontend of any ref against the Firestore and Auth emulators. A trigger bridge replays production's 25 Eventarc routes. Drive a feature from [features/](features/README.md) with Playwright, read the Firestore fields it wrote, and keep the evidence.

Two gates keep a run safe:

- **Production data.** The backend, bridge, seeds, and `fs.py` refuse to run unless their Firestore clients are bound to the emulator. The browser session aborts any request to a production Firebase host and fails the run.
- **Cost.** The backend can reach only loopback and the vendor groups this run allows. Every other outbound connection is refused and written to `egress.log` with the calling code. Our architecture is trigger-driven, so one write can cascade into crawls, LLM calls, and tracking. Allow only what the feature needs.

Run everything from `C:\Users\Mathan Krishna\Desktop\Work`.

## Launch

```powershell
just verify-up <backend-ref> [frontend-ref] [allow] [routes] [seed]
```

For example `just verify-up origin/mathan/my-fix`, or `just verify-up origin/main origin/main "" "" .claude\skills\verify-adaptify\features\seeds\cluster-priority.py`.

It fetches, puts clean detached worktrees at the refs (`worktrees\verify-be`, `worktrees-frontend\verify-fe`), and starts, in order: the emulators, the base seed, the optional feature seed, the backend, the bridge, and the frontend. Each step waits until the component is usable. A cold start takes about 3 minutes. It refuses to start on a busy port or a second bridge, and it never drives a stack it did not start.

- `allow`: vendor groups, comma-separated. Empty, the default, blocks every vendor. Groups are in `dev\egress_gate.py` (`openai`, `gemini`, `dataforseo`, `semrush`, `apify`, `google-search`, `images`, and so on), plus `llm` for every LLM group and `web` for any non-vendor host such as a crawl target. `email`, `crm`, `payments`, and `deploy` also need `-AllowOutbound` on `dev\start-local.ps1`, and only with Mathan's go-ahead.
- `routes`: bridge endpoints to forward, such as `/train_bot,/ask_bot`. Empty forwards all. Disabled routes are still watched and logged as `SKIP`.
- `seed`: a feature seed from `features\seeds\`.

`dev\start-local.ps1` takes the same options plus `-AllowHost` for one extra host and `-TestBotIds` for the bots whose broad triggers the bridge skips (default `local-test-bot-001`).

Everything the browser touches stays local:

- **Firebase.** The frontend code has no local-mode switch, so the launcher appends a local-only overlay to the worktree's `lib/firebaseConfig.js` that points Auth and Firestore at the emulators. Stop restores the file. Never commit that block.
- **Backend API.** The frontend builds `https://<NEXT_PUBLIC_API_ENDPOINT>/...` URLs, so the backend serves the same app on `http://127.0.0.1:8000` for the bridge and on `https://localhost:8443` for the browser, with a local self-signed certificate in `dev\certs\`. The frontend env points at `localhost:8443`.
- **Hardcoded production URLs.** About a dozen frontend files call `https://api.adaptify.ai` directly, mostly admin pages, the whitelabel plugin download, and email inbox auth. The drive session rewrites those calls to the local backend.
- **Everything else.** The session blocks production Firebase hosts, Cloud Run hosts, and tracking pixels. It lists any other external host in the manifest.

To use the stack from your own browser instead of a drive, open https://localhost:8443/docs once and accept the certificate warning. Your browser gets no rewrite of `api.adaptify.ai`, so stay off those pages.

## Find what a verification needs

1. Start with the defaults: no vendor, all routes.
2. Drive the feature.
3. Run `just local-logs egress`. It lists every host the backend tried, allowed or blocked, with the code that called it.
4. If the feature passed, the blocked calls were side effects it does not need. Record them in the feature's `Needs:` line and stop.
5. If it failed because a blocked call was on its path, allow only that group and rerun. Note the cost in the evidence.

The first cluster-priority run passed with no vendor while the gate blocked 8 Customer.io calls, 5 Apify calls, and a Selenium crawl. Without the gate those were real.

## Doctor

```powershell
just local-doctor
```

Read-only, exit 0 means safe to drive. It checks:

- the recorded processes are alive and own their ports,
- the backend and bridge logged their fail-closed pass,
- the frontend overlay is in place,
- the bridge routes are under 30 days old,
- the frontend, backend, and emulator UI answer.

It also prints the gate settings and an egress summary. Run it before the first drive, and after any drive that fails or surprises you.

## Drive

```powershell
just drive <feature-id> temp\<ticket>\verify\<feature-id>
```

The session signs in as `test@adaptify.dev` / `testtest123` in headless Chrome, runs `features\recipes\<id>.cjs`, and saves a screenshot and an ARIA snapshot at each step. `node dev\drive\session.cjs <recipe> --feature <id> --out <dir> --headed` shows the browser.

Shell access to the emulator, for seeding a state or firing a trigger the way the frontend would:

```powershell
.\article-writer-cloud-repo\venv\Scripts\python.exe dev\drive\fs.py get bots/<botId> <field> ...
.\article-writer-cloud-repo\venv\Scripts\python.exe dev\drive\fs.py set bots/<botId> '{"<field>": "now"}'
.\article-writer-cloud-repo\venv\Scripts\python.exe dev\drive\fs.py list bots/<botId>/keywords --limit 30
```

For a change with no feature file yet, write the feature file, its recipe, and a seed by the contract in [features/README.md](features/README.md). A recipe check must be able to fail. Before asserting that something is absent, assert that the view it would appear in has loaded.

## Debug

| Command | Shows |
|---|---|
| `just local-logs` | The last lines of every component, labeled |
| `just local-logs triggers` | Each Firestore event and the endpoint it fired or skipped, with the status |
| `just local-logs egress` | Outbound attempts by host and by caller |
| `just local-logs errors` | Tracebacks, errors, blocked egress, and 5xx responses across components |
| `just local-logs backend 200` | One component, more lines |

Logs live in `dev\run\<stamp>\`: `emulator.log`, `seed.log`, `backend.log`, `bridge.log`, `frontend.log`, `egress.log`. With no stack running, `local-logs` shows the last run. The emulator UI at http://localhost:4000 browses every document.

## Evidence

A proof drives the real user path, not an internal setter, unless the feature file names a Firestore field as the only entry point. It captures the action and the resulting state, and reads every written field back from Firestore.

Each drive writes to its `--out` directory:

- numbered screenshots and ARIA snapshots,
- `manifest.json` with the steps, the checks, console errors, and a verdict. It also records blocked production requests, calls rewritten to the local backend, blocked tracking, and other external hosts. A production request fails the run.

The verdict is VERIFIED only when every check passed and at least one ran. Put the evidence in `temp\<ticket>\verify\`. Report the trigger lines and the egress summary with it. When a drive passes, update the feature's status in [features/README.md](features/README.md).

## Cleanup

```powershell
just local-stop     # stop the recorded stack; logs and evidence stay
just local-reset    # also wipe dev\emulator-data so the next start seeds fresh
```

Stop kills only the PIDs in `dev\run\current.json`, with their children. It lets the emulator export its data first, removes the frontend env file, and restores the overlaid `firebaseConfig.js`. Run it after a failed start too.

The verify worktrees are reused by the next `verify-up`. Never `rm -rf` a worktree on Windows, because it follows the `venv` link and deletes the main venv. Use `git worktree remove`.

## Helpers

| File | What |
|---|---|
| `dev\verify-up.ps1` | Worktrees at refs, then start |
| `dev\start-local.ps1` | Launch, PIDs, and logs in `dev\run\` |
| `dev\local-stack-doctor.ps1` | Doctor |
| `dev\local-stack-logs.ps1` | Log views |
| `dev\local-stack-stop.ps1` | Cleanup |
| `dev\run_backend.py` | Backend launcher: keys by allowed group, egress gate, fail-closed emulator check |
| `dev\egress_gate.py` | Vendor groups and host patterns. Add a group when a new vendor shows up in `egress.log`. |
| `dev\trigger_bridge.py` | Eventarc replay from `dev\bridge_routes.json` |
| `dev\sync_bridge_routes.py` | Regenerates the routes from the real triggers, read-only. Run `just local-sync-routes` when production adds a trigger. |
| `dev\frontend-emulator-overlay.js` | The local-only frontend emulator wiring |
| `dev\seed.py` | Base seed |
| `dev\drive\session.cjs` | Playwright session and evidence. Uses the frontend's own Playwright and the installed Chrome, so nothing to install. |
| `dev\drive\fs.py` | Emulator-only Firestore get, set, and list |

The bridge cannot replay the HTTP routes Cloud Scheduler calls, such as `/autopublish-round`. Unknown, not yet tried: how those routes authenticate locally. Read `restricted_app` in `main.py` before calling one, or call its handler from a script.
