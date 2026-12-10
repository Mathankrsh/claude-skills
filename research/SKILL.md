---
name: research
description: Map what the code on origin/main actually does before a change, as facts only. Use for "how does X work", before a fix or small feature, or when another skill needs every place that does the same job, its upstream writers, and its downstream readers.
---

# Research

Produce a **fact map** of one area of the codebase, read from `origin/main`. The map feeds a design decision, so it records what the code does and never what it should do.

Our codebase often does one job in several places, each in its own way. A comment, a function name, or one call site tells you what someone meant. Only the executed lines tell you what happens. Every claim in the map cites the `file:line` that runs.

## 1. Write the questions

Turn the task into 3 to 8 concrete questions about the code. Each question names a behavior, a field, or a flow, and can be answered from source. Good questions force a look at every surface the change could touch:

- Which code paths do this job today, across backend handlers, triggers, crons, frontend reads, and scripts?
- Who writes each field involved, and who reads it?
- What status transitions or Eventarc triggers fire around it?

Leave the planned fix out of the questions. A researcher who knows the fix looks for support for it, and the map turns into an opinion.

**Done when** each question is answerable from code and none of them names the fix.

## 2. Pin the source

Run `git fetch origin` in each repo the questions touch. Read from `origin/main` with `git show origin/main:<path>` or `git grep <pattern> origin/main`, or from a worktree cut from `origin/main`. A local branch can be stale.

## 3. Explore

One area that fits in one or two modules takes one explorer. A flow that crosses backend, frontend, and triggers takes 2 to 4 explorers, one per angle, all spawned in one message. Use the Explore or general-purpose agent at medium effort. Give each explorer the brief in [explorer-brief.md](explorer-brief.md), with its questions and angle filled in.

If the map is small enough to build in a handful of reads, do it yourself with the same brief.

**Done when** every explorer has returned.

## 4. Check the map

Before you hand the map on, check it yourself:

- Open the `file:line` for each safety fact and each same-job site. Confirm it says what the map claims.
- For each same-job site, check the map says how it differs from the others, or that it matches.
- Mark each claim **verified** (you read the executed line) or **inferred** (from a name, comment, or partial trace). An inferred claim that the design will rest on gets read until it is verified.

**Done when** every safety fact and every same-job site is verified, or is listed under open gaps with the reason.

## Output

Write the map in chat, or to `temp/<ticket>/research.md` when another session or a later step needs it. Use these sections:

- **Same-job sites.** Every place that does this job. For each one, how it really does it and how it differs from the others.
- **Writers.** Every path that writes the fields involved, with the fields each one sets and clears.
- **Readers.** Every consumer downstream: handlers, triggers, frontend views, projections, exports, other services.
- **Triggers and transitions.** Eventarc triggers, status changes, and crons that fire around this area.
- **Safety facts.** The one or two facts any change here is safe because of. For example, "only the publish handler clears `publishError`".
- **Open gaps.** What the map could not settle, and why.
