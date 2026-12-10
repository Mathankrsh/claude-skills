---
name: verify
description: Prove a change works on the real code path before it ships, with evidence a reviewer can rerun. Use after implementing a fix or feature, before a PR, or to check someone else's branch. Picks the check (emulator E2E with screenshots, seeded backend emulator run, real-data dry run, or tests) by what the change touches.
---

# Verify

Prove the change works on the same surface where the behavior lives. Unit tests show that a branch of code behaves. They do not show the bug is gone, or that the feature works in the product.

## 1. Name the claim and the safety facts

Write down, before running anything:

- **The claim.** What a person will observe now. For a bug, the reported symptom no longer happens. For a feature, the new behavior happens.
- **The control.** One unaffected record or flow that must behave exactly as before.
- **The safety facts.** The one or two facts the change is safe because of, from the research map or the plan. For example, "no other path reads `publishError` after success".

**Done when** all three are written.

## 2. Pick the checks

Run every row the change touches. Commands and patterns are in the linked sections.

| The change touches | Check | How |
|---|---|---|
| Pure logic | The `/tdd` tests | `dev-workflow/testing.md` §8 |
| Firestore writes, trigger handlers, status transitions | The real handler on the seeded Firestore emulator, then read back the written fields | `/verify-adaptify` |
| LLM chains or vendor APIs | A real-code dry run with writes printed, not sent | `testing.md` §1, `scripts/dry-run-template.py` |
| Logic that reads production data shapes (fetch, then compute) | The real function over real production docs, read-only, I/O stubbed | `testing.md` §9 |
| A frontend view or flow | The real components against the emulator, a screenshot per state | `/verify-adaptify`, `testing.md` §10 for render faults |
| Parallel paths that write the same fields | A field consistency check across every path | `testing.md` §2 and §3 |
| A log line that monitoring or the PR's Rollout section relies on | Run the path and find the exact line in the output | `codebase-standard.md` Logging |
| Handlers, triggers, or crons that can run twice | Run the same event twice, and confirm one end state | `principles/make-operations-idempotent.md` |

When two checks both fit, run the one closer to the real product. When the right check is too costly to run, say so and name the post-deploy check that will cover it.

**Done when** each touched row has a chosen check, or a stated reason it has none.

## 3. Run them safely

- **The emulator is fail-closed.** Every emulator script asserts its client points at the emulator before it writes anything. Run emulator test files alone, never in one command with other tests. A module imported earlier binds to production.
- **Real-backend UI tests use `demo_site` only.** Never open a customer bot, even read-only. Seed `demo_site` for the test with `dontTrigger` set first.
- **Check the signed-in account** before a local frontend run. A rule denial or a gated button fails without any error.
- **Production stays read-only.** Any production Firestore write stops here for Mathan's go-ahead through `/datafix`.
- **Paid APIs get the smallest sample that proves the point.** If 3 calls prove it, run 3.

## 4. Climb the evidence ladder

Take each claim and safety fact as far up this ladder as is cheap, and say where it stopped:

1. Asserted. Worth nothing alone.
2. Pointed at. A real `file:line`.
3. Walked. The bad case traced step by step and shown not to happen.
4. Ran. A script or test that calls the real code and fails loudly if the claim is wrong.
5. Reproduced. Seen in the running product, emulator or local stack.

The claim needs step 4 or 5. A safety fact needs at least step 3. For a bug, the same check that showed the failure now shows the fix.

## Report

Give each check one verdict:

- **VERIFIED.** It ran on the real path, and the evidence is attached.
- **SIMULATED.** It ran with a stand-in, such as a watcher in place of Eventarc. Name the stand-in.
- **NOT VERIFIED.** It did not run, or ran on the wrong surface. Name the post-deploy check that will cover it.

An inconclusive result is NOT VERIFIED. Attach the evidence: before and after output for a bug, a screenshot per state for UI, a dry-run receipt with inputs, outputs, and counts for data paths. Keep the artifacts in `temp/<ticket>/`, and inline the key numbers in the PR body.
