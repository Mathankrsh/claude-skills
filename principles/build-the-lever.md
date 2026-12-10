# Build the lever

When the work is not trivial, build the tool that does it or proves it, instead of doing it by hand.

A script, codemod, or audit does the work the same way every time and reruns for free. A reviewer can read and rerun it. Hand-done work can only be checked by redoing it. A script turns "trust me" into "run this".

- Do the first unit by hand to learn the recipe, then build the tool. Prove it by rerunning on that unit and diffing against your hand-done result. Make it safe to rerun.
- Use a script for edits, an audit script for "which bots are affected", a dry-run for verification. `scripts/` holds the templates.
- A script that handles every unit in one pass beats fanning out subagents to hand-apply the same edit.
- If a change would touch more than about 500 lines of similar edits, script it.
- Build the smallest script that does or proves the job, never a framework.

The bar is triviality, not repetition. A one-off still earns a script when the script is what makes the work checkable.
