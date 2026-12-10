# Hyrum's law

With enough consumers, every observable behavior of a system is depended on by somebody, whatever the contract says. That includes field names, status values, ordering, timing, error text, and bugs.

**Here, the consumers you cannot see from the diff:** the frontend views, the homepage projection, the WordPress plugin, customer sites that render our output, CSV exports, Notion and support scripts, Cloud Run jobs on another revision, and log-based alerts keyed on `[PREFIX]` strings.

- **Before changing anything observable,** list its readers with `/research`, including the ones outside this repo.
- **A "safe" change can still break someone.** Tests cover the contract, not what consumers really depend on.
- **Expose less.** Every field you add to a doc or a response becomes a commitment.
- **When behavior must change,** move the readers in the same change, per [migrate callers, then delete](migrate-callers-then-delete.md), or keep the old behavior for the readers you cannot move.
