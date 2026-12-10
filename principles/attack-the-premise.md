# Attack the premise

When two or more fixes that share one premise have failed the same check, suspect the premise, not the fixes.

**Why.** Each failed fix is evidence against the belief it assumed. A third fix on the same belief spends effort where the evidence already says the cause is not.

**Pattern:**
- **Write the premise down.** It is the one sentence every failed fix assumed.
- **Test it before the next fix.** Find an observation that would come out differently if the premise were false, and make it. Look at how the failures are spread, not only how big they are. Make the check rerunnable, per [build the lever](build-the-lever.md).
- **Follow the evidence.** If it contradicts the premise, the cause is elsewhere. Look for what the failures share that the premise did not predict. If it confirms the premise, ask the next "why", per [fix root causes](fix-root-causes.md).
- **Remove the condition instead of compensating for it.** A mechanism that cleans up after a cause leaves the cause in place and adds work on every run.

**Stop.** Do not start the next fix before the premise is written down and tested.
