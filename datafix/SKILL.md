---
name: datafix
description: Safely fix Firestore data issues after investigation has identified a root cause classified as DATA ISSUE. Handles dontTrigger protocol, dry-run verification, and safe writes. Use when investigation found corrupted/missing/wrong Firestore data that needs manual correction. NEVER runs without explicit user permission.
---

# Data Fix

**BEFORE YOU START**: Read `CLAUDE.md` from the Work root. Every Firestore write in this skill needs Mathan's explicit go-ahead.

Apply a safe Firestore data fix for a proven root cause. Root cause must already be identified (from `/newinvestigate` or similar). If you don't have a confirmed root cause, stop and investigate first.

## Motto

**Move by truth. READ ONLY until explicitly told to write.** Present the fix plan, wait for "go ahead", then execute.

## Phase 1: Understand the Fix

From the investigation findings, confirm:
- [ ] Which document(s) need fixing (collection/doc IDs)
- [ ] Which field(s) are wrong and what they should be
- [ ] Whether this is a single doc or multi-doc fix
- [ ] Whether keyword docs are involved (DANGER — see Safety Rules)

## Phase 2: Plan & Present

Write the fix plan and present to the user. **Do NOT execute yet.**

```
## Data Fix Plan

**Target**: bots/{botId} (or keywords, conversations)
**Fields to change**:
- field_a: current_value → new_value
- field_b: DELETE_FIELD

**Safety**:
- dontTrigger will be set FIRST
- [keyword docs involved? conversation docs instead?]

**Dry run output**: [what the script will print before executing]

Waiting for your go-ahead.
```

## Phase 3: Build Script (DRY_RUN = True)

Use `scripts/data-fix-template.py` as the starting point. Every script must:

1. **DRY_RUN = True by default** — prints what it WOULD do, changes nothing
2. **Read current state first** — print the doc's current field values before proposing changes
3. **Set `dontTrigger: true` BEFORE any other write**
4. **Make the fix**
5. **Verify** — re-read the doc and print the new values
6. **Remove `dontTrigger`** only after verification

Run the script in dry-run mode and show the user the output.

## Phase 4: Execute (only after explicit "go ahead")

1. User says "go ahead" → set `DRY_RUN = False`
2. Run the script
3. Show the verification output (re-read the fixed docs)
4. Confirm the fix is correct

## Safety Rules — Non-Negotiable

- **NEVER write to keyword docs directly.** Keyword writes trigger Eventarc → `on_train_bot` → autoplanning cascade. Update conversation docs instead when possible.
- **Always set `dontTrigger: true` FIRST** on every target doc before any other write.
- **Use individual `update()` calls**, not `set(merge=True)` on subcollection docs. Orphan docs fire Eventarc triggers → error emails.
- **For multi-doc fixes**: set `dontTrigger` on ALL target docs first, then apply changes.
- **`dontTrigger` on a bot doc is not an instant stop.** On origin/main, `/train_bot` still runs article-policy reconciliation, the backlink FAQ step, the WordPress credential sync, the Google Sheets sync, and the homepage projection refresh before it checks the flag. Check whether your write touches fields those steps read, and say so in the plan. See `foundation/architecture.md`.
- **Never batch-write keyword docs.** A single 404 in a batch rolls back everything.
- If a keyword-level fix is truly needed: update the conversation doc's `publish.*` fields instead, or ask the user about the safest approach.

## Phase 5: Close

After the fix is verified, tell Mathan in chat what CS needs to know. There is no fixed format. Decide from this case what the customer needs to hear, what they still have to do, and what to leave out, and write it the way a person would explain it. Do not write di-review, CS summary, or team doc files. Write only the truth, with no claims that soften or oversell the fix.

## Delegation

Follow the Delegation section in `CLAUDE.md`.
