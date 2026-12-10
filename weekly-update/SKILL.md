---
name: weekly-update
description: Draft Mathan's reply to the weekly product update thread, covering everything merged, deployed or switched on in the window, with PR and MR links.
disable-model-invocation: true
---

# Weekly product update

Draft Mathan's reply to the Engineering bot's "what did you ship this week?" Slack thread. The reader is the whole team and, through #general, the user base. Dom's bar for it: show what product and business impact we made, so the post stays easy to skim. Leave out the full list of everything done.

Arguments, all optional: the pasted thread text, or a window such as `2026-11-09 to 2026-11-16`.

## 1. Fix the window

Take the start and end, with times and time zone, from the thread text. The thread names them exactly, for example "from Monday 2 Nov 16:00 GMT to Monday 16 Nov 23:59 GMT". With no thread, use last Monday 00:00 GMT to today 23:59 GMT, and say which window you used.

Done when you have two UTC timestamps.

## 2. Gather every source

Run these in parallel. Every source is read-only.

- **Merged backend PRs:**
  `gh pr list --repo Adaptify-SEO/article-writer-cloud-repo --author "@me" --state merged --search "merged:>=<startDate>" --limit 100 --json number,title,mergedAt,url`
- **Open backend PRs:** the same command with `--state open`, and no search filter.
- **Frontend PRs:** the same two commands with `--repo Adaptify-SEO/adaptify-frontend`. The frontend moved from GitLab to GitHub on 2026-11-26.
- **Frontend MRs, only for a window before 2026-11-26**, run from `ai-templates/ai-templates`:
  `glab mr list --author=@me --all --per-page 100 -F json --repo hansjan_kamerling/ai-templates`. Keep MRs with `merged_at` in the window, and MRs whose state is `opened`.
- **WordPress plugin:** `gh pr list --repo di-su/ada-seo-wordpress-plugin --state all --limit 10 --json number,title,state,mergedAt,url`
- **Notion daily updates:** query the "Mathan Weekly" data source `collection://33b2fdaa-f165-80da-8996-000b33211b55`, filter by `"Created at"`, and fetch each week page that overlaps the window. The daily toggles give the product reason for each PR, plus any data fixes, approvals and blockers.
- **`Work/CHANGELOG.md`:** read the entries dated in the window. They hold each change's reason, what was verified, and what was not verified.

Done when every merged PR and MR in the window is matched to a reason from Notion or the changelog. If one has no reason, read its PR or MR body.

## 3. Classify

- **Shipped:** merged inside the window. On the start day and the end day, check the exact `mergedAt` time against the window, because a morning merge on the start day often belongs to the last update.
- **Gated:** merged but not open to customers, such as beta, pilot, team only, a switch that is off by default, or a launch that waits on someone's confirmation. It still counts, but label it.
- **Ready, not merged:** open PRs and MRs with finished work. Leave out drafts and dead branches.
- Leave out closed PRs and MRs that were replaced by a later one.

Done when every PR and MR from step 2 is in one class.

## 4. Write the draft

Group by product feature, not by PR. One bullet can carry many PRs. Order bullets by customer impact, biggest first. Put the small fixes in one short group at the end.

Use the team's format:

```
• Feature name (live 12 Nov): who it helps, what changed for them, and why that matters.
  BE: #5189, #5207   FE: !2541
```

- Write each PR and MR as a markdown link with its full URL. Readers do not have this workspace.
- Name the customer when a fix came from a customer ticket, such as "AlphaOmega" or "CC&A".
- Label gated items in the date brackets, for example "(beta, 12 Nov)" or "(team only)".
- State plainly what is not yet tested, such as "No real post to Google is tested yet".
- Follow `/unslop` and `/nice-talk`. Write names as plain text, with no @ mentions.

Sections, in this order:

1. **Shipped** in the window.
2. **Ready, not merged**, one line each.
3. **Check before posting:** each place where merged and live may differ, such as a launch that waits on confirmation, a backend PR that is still open, or a data step that is not done yet. Also list each merge close to the window edge that you included or left out.

Done when every shipped PR and MR appears in one bullet, and every claim matches the changelog or Notion.

## 5. Hand it over

Give the draft in chat, ready to paste. Mathan posts it himself. Then give a short list of the items you cut as too small, so he can add any of them back.
