---
name: todo
description: Mathan's personal task list, the Work Queue artifact. Use when he says "add this to my todo", asks what is on his todo list, or says a task is done.
---

# Work Queue

Mathan's tasks live in the shared database of one published artifact. Read and write it with the `ArtifactData` tool (load it with ToolSearch `select:ArtifactData` if it is deferred).

- **URL:** `https://claude.ai/artifact/38T46FsG5vd4KPDr1jGrz5`
- **Collection:** `tasks`, one document per task.
- **Page source:** `app.html` in this folder. Republish it with the `Artifact` tool and this `url` only when the page itself changes.

The page shows every write live. Only Mathan (the owner) can read or write the store. This is personal data: no Firestore, no `/datafix`, no approval step. Write tasks in plain short sentences.

## Task document

| Field | Type | Value |
|---|---|---|
| `title` | string | Required. One line, starts with a verb. |
| `notes` | string | Context a later session needs: ticket, customer, what "done" means. `""` if none. |
| `status` | string | `"open"` or `"done"`. |
| `due` | string or null | `"YYYY-MM-DD"` in Mathan's local date, or `null`. |
| `priority` | string | `"high"`, `"medium"` or `"low"`. Default `"medium"`. |
| `tags` | string[] | Lowercase, no `#`. Ticket, customer or area: `["ooda", "autofix"]`. |
| `links` | object[] | `{ "label": "PR #5229", "url": "https://..." }`. Label optional; the page labels GitHub PRs and Notion links itself. Use `https://` only. |
| `createdAt`, `updatedAt` | string | ISO 8601 UTC timestamp. |
| `doneAt` | string | ISO timestamp when done, `""` while open. |
| `source` | string | `"claude"` for anything you write. The page shows "via Claude". |

## Add

`action: "set"`, `collection: "tasks"`, a new `doc_id` of `t-<YYYYMMDD>-<short-slug>` (for example `t-20261126-review-gbp-pr`), no `if_version`. Fill every field. Draw `notes`, `tags` and `links` from this session: the ticket, the PR or MR URL, the Notion page. Then tell Mathan the title and due date in one line.

## List

`action: "query"`, `collection: "tasks"`, `query.where: [["status", "==", "open"]]`. Sort in your reply: overdue first, then priority, then due date. For "today", keep tasks with `due` on or before today.

## Complete or edit

Find the task by `query` or `list`, then `action: "update"` with the `if_version` from that read. Complete is `{ "status": "done", "doneAt": <now>, "updatedAt": <now> }`. Delete only when Mathan asks to delete; done tasks stay as a record.

## Install

On Claude for Windows or Mac: open the URL, then Share menu, "Install as app". The page also shows an "Install as app" button there.
