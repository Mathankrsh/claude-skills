# Sequence verifiable units

Order work as small units, each ending in a state you can check. Do not move on until the current one is green.

**Why.** A break caught at the unit that caused it is cheap to find. A break caught after a batch is buried, and you have already built on a broken base.

**Execution.** In a sweep, a migration, or a run of similar edits, verify each change before the next: known-good state, one change, run the check, then proceed. Rebase onto `origin/main` first so each check measures against the real baseline.

**Delivery.** Stack commits in the order that proves the work. The usual shape is the failing repro first, then the fix on top. Other good orders: removal before the reshape, the baseline capture before the change, the shared helper before its callers. Each commit stands alone, and the sequence reads as an argument.
