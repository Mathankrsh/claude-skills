# Make operations idempotent

Design every state-changing operation so it reaches the right end state however many times it runs, and wherever the last run stopped. Ask: "What happens if this runs twice? What if the last run crashed halfway?"

**Why.** Eventarc delivers at least once. Cloud Run retries, crons overlap, and scripts get rerun by hand. If leftover state changes the next run's outcome, every retry becomes a debugging session, or a duplicate article, email, or charge.

**The idea.** Derive each step from the state that exists, not from what the last run meant to do. Read the current state, compare it to the goal, and apply only the difference. A step written this way is safe to repeat.

- **The dedup key comes from the intent, not the attempt.** Use the keyword id plus the action, not the event id, which changes on redelivery.
- **Claim work atomically.** Use `create()`, which fails if the doc exists, or a transaction. A read followed by a write is a race.
- **Three outcomes, not two.** A call to a vendor can succeed, fail, or leave you not knowing. Treat "unknown" as its own case, and check before you retry a write that may have landed.
- **Leftovers must look stale.** A lock, a "processing" status, or a half-written doc must be recognizable as abandoned by the next run, with a timestamp it can judge.

**The test.**
1. What happens if this runs twice in a row?
2. What happens if the last run crashed at each possible point?
3. Does a rerun converge to the same end state?

If any answer is "it depends on what was left behind", the operation needs a reconciliation step.
