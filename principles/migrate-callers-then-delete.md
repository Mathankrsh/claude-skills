# Migrate callers, then delete

When a new internal function or path replaces an old one, move every caller and delete the old one in the same change. Do not leave both alive behind a compatibility layer.

**Why.** Two live ways to do one job is how the codebase ends up doing the same thing differently in different places. The old path keeps getting new callers, and bugs get fixed in one path but not the other.

- Find every caller with `/research`, including scripts, crons, and the frontend.
- Move them, update tests to assert the new contract, and delete tests that only protected the old internals.
- If you own the old path, you migrate its users. Do not mark it deprecated and leave the rest for someone else.

**When it does not apply.** A caller you cannot change in this release, such as a customer's WordPress plugin version or an old Cloud Run job revision. Keep the old path for them, say so in the PR, and name what will remove it. Within one ticket, migrate only the callers the ticket's scope covers, and list the rest as untouched with a reason.
