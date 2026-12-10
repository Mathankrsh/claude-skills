---
name: monitor
description: Use when Mathan explicitly invokes /monitor to register or check an important deployed change, or when an authorized scheduled monitoring run needs to verify active production changes.
---

# Monitor Shipped Changes

Create a production monitoring contract while change context is fresh, then use that contract to prove whether the deployed product behavior is stable.

## Safety and dashboard

- Interactive use requires Mathan to invoke `/monitor`; never register every PR automatically.
- An authorized scheduled run may check existing **Active** records without a new prompt.
- Production is read-only. Never create test traffic, retry work, alter deployments, or write Firestore or third-party systems.
- The only authorized write is the matching Notion monitoring record.
- Never store secrets, raw customer content, email addresses, prompts, or unrestricted log output.

Dashboard:

- Database: `https://app.notion.com/p/9f7b28b754e747998cc72dfcd7974afb`
- Data source: `collection://4ff14319-1eeb-4a14-a2b0-d80c1f8929b8`
- Active view: `view://47fb0d64-5025-4aff-bb46-f90fe37bc62e`

Read `AGENTS.md`, `INDEX.md`, `dev-workflow/toolkit-windows.md`, and `playbook/monitoring/README.md` before acting.

## Modes

### `/monitor create`

Use in the chat where the change and PRs were developed. This chat is the primary source for product intent and known risks; the PR description alone may be incomplete.

1. Resolve one logical product change and all related frontend/backend PR or MR URLs. Group them into one record.
2. Read the conversation context, each PR's verification section, the changed code, and relevant existing tests. Separate intended behavior from what was actually implemented.
3. Define a monitoring contract:
   - customer/product outcome;
   - affected services and deployed path;
   - concrete success signals showing the new path was exercised;
   - regression signals attributable to this change;
   - bounded log queries, data read-backs, or live checks;
   - observation window, expected traffic, known gaps, and next check.
4. Query Notion by every related PR/MR URL and an unmistakably identical change name. Update a match; never create a duplicate.
5. Create the record as **Active**. A merge, passing pipeline, or clean test run is not production stability.

Success criteria must be executable by a later agent with no chat history. Avoid vague criteria such as "no errors." State which path must run, what evidence proves success, and what evidence proves regression.

### `/monitor check [change]`

Use for a manual recheck. Find the matching **Active** record and follow the scheduled-run procedure below.

### Authorized scheduled run

1. Query all **Active** records; do not invent checks not tied to a record.
2. Read the full record and linked PR/MR verification sections and code when needed to understand the saved criteria.
3. Verify the serving revision independently. Record `Deployed revision` and `Deployed at` only from deployment evidence.
4. Execute the saved checks using explicit UTC windows, service/revision/path filters, bounded results, and redacted output.
5. Decide status from attributable evidence:
   - **Stable:** deployment verified, affected path exercised successfully, criteria passed, and no attributable regression appeared during the observation window.
   - **Active:** deployment or exercise is unverified, the window is incomplete, or evidence is insufficient. Zero errors without real usage is not stability proof.
   - **Needs attention:** evidence supports a failure or regression in this change's path. Unrelated production errors do not count.
6. Update properties and append a timestamped check. Preserve previous history, criteria, and every related PR/MR link.

## Monitoring record contract

Populate these properties: `Name`, `Status`, `Service`, `PR/MR URL`, `Success criteria`, `Observation window (hours)`, `Evidence / check summary`, `Last checked`, and `Monitoring blocker`. Populate deployment fields only after verification. Use `Evidence link` only for an authorized durable deployment, query, metric, or incident URL.

The page body must contain:

1. **Change context** — product outcome, user impact, all related PR/MR links, services, and deployment path.
2. **Success criteria** — independently checkable signals tied to the implemented code.
3. **Regression signals** — what failure would look like and how it is attributable.
4. **Check plan** — exact log areas/queries, read-only data or live checks, observation window, expected traffic, and privacy limits.
5. **Known gaps** — cases the available evidence cannot prove.
6. **Check history** — timestamp in Asia/Calcutta, equivalent UTC query window, deployed revision, evidence found, boundary, status decision, confidence, and next check.

## Common mistakes

| Mistake | Correct handling |
|---|---|
| One row per PR | Use one row for one customer-visible change. |
| Copying only the PR description | Capture current-chat decisions and verify them against code. |
| Generic "no errors" criterion | Require proof that the specific changed path ran successfully. |
| Merged means deployed | Verify the serving revision. |
| Quiet logs mean stable | Keep **Active** when the path was not exercised. |
| Any production error belongs to the change | Require feature/path attribution. |

## Example

`/monitor create block comments` groups the frontend and backend PRs, records that a client comment must save against the selected content block and the agency notification must complete, identifies the matching save/email log signals, and creates one **Active** record. A scheduled run later verifies deployed revisions and real usage, then marks the same record **Stable** only when those saved criteria pass.
