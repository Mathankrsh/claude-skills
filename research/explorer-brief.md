# Explorer brief

Paste this into each explorer's prompt, with the bracketed parts filled in.

---

You are mapping part of a codebase. Gather facts. Do not conclude, recommend, or propose changes.

**Repos:** [repo paths]. Read from `origin/main` only: `git show origin/main:<path>` and `git grep <pattern> origin/main`. A local checkout can be stale.

**Angle:** [the slice this explorer owns, e.g. "backend writers of the publish status fields"]

**Questions:**
[numbered questions]

**Rules:**
- Cite `file:line` for every claim, from the line that executes. A comment, docstring, or function name is a lead to follow, not evidence.
- The same job is often done in several places in different ways. Search by the domain concept as well as by identifiers: field names, status values, collection names, and the words a person would use for the job. Report every match and where you searched, including searches that found nothing.
- Follow each field to its writers and its readers, including frontend code, Firestore triggers, crons, and scripts.
- Mark each claim **verified** (you read the executed line) or **inferred** (and from what).
- Do not invoke skills or spawn agents.

**Return, under 600 words:**
- **Same-job sites:** each place, how it does the job, how it differs from the others.
- **Writers:** each path, the fields it sets and clears.
- **Readers:** each consumer.
- **Triggers and transitions:** what fires around this area.
- **Non-obvious things:** behavior a reader of the names alone would get wrong.
- **Open questions:** what you could not settle.
- **Searched:** the patterns you searched, so gaps are visible.
