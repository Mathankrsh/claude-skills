# Laziness protocol

Bias toward deletion and the smallest change that solves the problem.

- **Consolidate decisions.** Do not repeat the same choice in several places. Put it behind one source of truth and pass the result on.
- **Minimize the diff.** Make the smallest change that solves the real problem. Fewer lines beat elegant boilerplate.
- **No layers for their own sake.** A new wrapper, flag, or parameter threaded through five calls must remove more complexity than it adds.

Smallest change is measured against the real problem. A one-line guard at the symptom is small but solves nothing, per [fix root causes](fix-root-causes.md).
