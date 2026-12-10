# Fix root causes

Fix the fault, not the place it surfaced. The symptom is where a wrong state became visible. The root cause is the first place the system did something it should not do, or failed to handle a state it should handle.

**Why.** A symptom fix hides the evidence and leaves the fault free to surface somewhere else. The code then carries a workaround for a bug nobody named.

**Pattern:**
- Reproduce first.
- Ask "why" at each step until the answer is a wrong decision in the code, not a consequence of an earlier one.
- When stuck, instrument. Read the real error and the real state.
- Ask whether the state that triggered the symptom is legitimate. If the system may be in that state, the code that broke on it is the root cause, and handling the state there is the fix. If the state should never exist, a check where it broke hides the bug. Find what produced the state. Guards, retries, swallowed errors, clamped values, and default fallbacks are the usual ways to hide one.
- When something fails only after a retry or restart, suspect persisted state first: a flag left set, a half-written doc, a stale projection.
- Check for the pattern, not just the instance. Find every place with the same fault and fix them all.
- If a workaround needs a paragraph of comment to justify it, the code is wrong.
- If the deciding fact took a deep dig to find, propose the cheap, always-on signal that would have shown it at first look, such as a log line with a `[PREFIX]`.
