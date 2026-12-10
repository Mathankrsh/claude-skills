# Auto-Fix 500-page scan

A scan reads its first 60 pages, then background batches read up to 500. Each batch is a `/train_bot` event started by `siteFixes.batchStatus: "starting"`. It reads up to 100 pages, drafts their fixes, and hands off to the next batch. The last batch re-scores the site and starts generate. The Technical SEO page shows "Checking more of your pages: N read so far." while `siteFixes.scanMorePages` is on, and a fix group opens with 50 rows and a "Show 50 more" button.

## Sub-features

- `a500-chain`: on `demo_site`, a run mid-chain (490 read, 4 queued) reads 4, hands off, reads exactly the 6 left to reach 500, and runs the final step.
- `a500-stuck`: a batch stuck "in progress" for 2 hours is retried once by `sweep_stuck_site_fix_stages`, and the chain resumes.
- `a500-ui`: the progress line, 50 rows then 100 after "Show 50 more", and the group checkbox selecting all 500.

## Driving it

Preconditions: Needs: `llm,web` for `a500-chain` and `a500-stuck` (the batch reads repurpuzai.com and drafts fixes); no vendor for `a500-ui`. The base seed is loaded.

- **Chain.** Run `seeds/autofix-500-chain.py`, then write `{"siteFixes": {"batchStatus": "starting"}}` to `bots/demo_site` with `dev/drive/fs.py set`. Use nested JSON: `fs.py` merges, so a dotted key lands as a literal field. Watch `just local-logs backend` for `[SCAN_BATCH] chain_final`. Read back: `batchStatus` "done", no `scanMorePages`, `pagesCrawled` 500, `proposalSiteAudit.finishedAt` unchanged, `rescoredAt` set, every `pageEvidence` doc under run `r-verify`.
- **Stuck.** Re-run the chain seed, then run a script that sets `batchStatus` "in progress" with `batchStartedAt` 2 hours ago and calls `sweep_stuck_site_fix_stages` against the emulator. Expect one `stuck_retry ... stage=batch` and a resumed chain.
- **UI.** `just drive autofix-500-ui temp\<ticket>\verify\autofix-500-ui`. The recipe seeds `local-test-bot-001` (installed script, 500 pages with a draft title fix, 160 read) and checks each step.
