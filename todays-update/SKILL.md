---
name: todays-update
description: Gather what Mathan did today across git, PRs, MRs, sessions and local docs, and draft the day's bullets for his Notion weekly page.
disable-model-invocation: true
---

# Today's update

Draft Mathan's daily update for the day toggle on his Notion weekly page. The reader is Di and the team: one bullet per ticket, what changed for the product, links underneath. Mathan reads the draft first; the Notion write waits for his go.

Argument, optional: a date. Default is today in IST.

## 1. Fix the day

Use 00:00 to 23:59 IST on the day. Convert to UTC for GitHub and GitLab filters (IST is UTC+5:30, so the day starts 18:30 UTC the evening before).

Done when you have the IST day and its UTC start.

## 2. Gather every source

Run these in parallel. Every source is read-only.

- **Commits:** `git log --all --since="<day> 00:00" --author="Mathan"` in `article-writer-cloud-repo`, `ai-templates/ai-templates` and `ada-seo-wordpress-plugin`, after `git fetch -q origin`. If git fails in a repo, read the reflogs directly: `.git/logs/refs/heads/mathan/*` and `.git/worktrees/*/logs/HEAD` modified on the day. Tell Mathan git failed and why.
- **Backend PRs:** `gh pr list --repo Adaptify-SEO/article-writer-cloud-repo --author @me --state all --search "updated:>=<day before>"`, with number, title, state, mergedAt, createdAt, url.
- **Frontend PRs:** the backend command with `--repo Adaptify-SEO/adaptify-frontend`. The frontend moved from GitLab to GitHub on 2026-11-26. For a day before that, use `glab api "projects/hansjan_kamerling%2Fai-templates/merge_requests?author_username=<me>&updated_after=<UTC start>&state=all"`.
- **Local docs** changed on the day: `tickets/investigations/`, `docs/superpowers/specs/`, `docs/adr/`, `autofix-feature/change-log.md`, `CHANGELOG.md`, and the diff of `memory/TODO.md`. These give the reason behind each PR, data fixes run with Mathan's go, and decisions made with Dom or the team.
- **Sessions:** `list_sessions`, keep those with activity on the day. For a session with no PR, read its last few messages with `list_events` (small `limit`) to learn what it concluded.
- **The Notion page:** query the "Mathan Weekly" data source `collection://33b2fdaa-f165-80da-8996-000b33211b55` for the week's page and fetch it. Note the bullets Mathan already wrote for the day.

Done when every PR, MR, branch with commits, investigation and active session from the day is matched to a ticket or reason.

## 3. Write the draft

Group by Notion ticket, not by PR. One bullet can carry many PRs. Cover everything from the day, including work Mathan already wrote up, so the draft is his full record of the day. Rewrite his bullets in the same style and keep every fact and link they hold, and say which of his bullets each one replaces.

Write like Aleksandar's weekly page (`https://app.notion.com/p/4052fdaaf1658116ba8ef6382374c1e6`), the team's model for a clean update:

```
- <Verb> <what> for <Notion ticket mention>. <What the customer or team gets, in one sentence>. <One proof: a real number or test result>. <Status: merged and deployed, or not merged yet and why>.
  - <PR or MR link>
```

- Sentence case, 2 to 4 short sentences per bullet. Open with a past-tense verb: Merged and deployed, Fixed, Investigated, Prepared, Turned on.
- Put the ticket mention inside the first sentence, where it reads naturally, not tacked on at the end.
- Say the outcome, not the mechanism. Pick the 1 or 2 changes that matter and drop the rest; the PR holds the full list.
- Keep one number that proves it worked. Leave out file names, field names and internal tool names.

- State each item's real status: merged and deployed, merged, open, on a branch, or decided but not built.
- Name a customer when the work came from their ticket.
- Find ticket pages from the mentions on earlier days of the page. If a piece of work has no ticket, write the bullet without one.
- A data fix or a decision gets a bullet too, with no link.
- Follow `/unslop` and `/nice-talk`.

Done when every item from step 2 is in a bullet or listed as cut.

## 4. Hand it over

Give the draft in chat, ready to paste, then:

- each claim you could not verify, such as a branch whose push state is unknown;
- each item you cut as too small.

## 5. Write to Notion, on Mathan's go only

When he says to write it, fetch the page again, since he may have edited it. If anything changed since the draft, show the change before writing. Replace the bullets inside the day's toggle with the agreed set, and keep the line above the list, such as his note to Di. Use native Notion page mentions for tickets, and plain-text names for people, never user mentions.

Done when the update call returns with no warnings, and you have told him what was added.
