# Adaptify verification map

The maintained source for verifying what the product does for a user. Read this index, then use the matching feature file as the recipe. Each feature has a runnable recipe in `recipes/` and, when it needs more than the base seed, a seed script in `seeds/`.

## Baseline preconditions

- The stack is up from `just verify-up <ref>`, and `just local-doctor` exits 0.
- Each feature's Preconditions start with a `Needs:` line: the vendor groups (`-Allow`) and bridge routes (`-Routes`) the drive needs. "No vendor" means the defaults are enough.
- The base seed is loaded: `test@adaptify.dev` / `testtest123`, the user doc, `bots/local-test-bot-001` with `status: ready`, and the team doc with beta flags on.
- Vendor mode is `none` unless the feature file says otherwise.
- Never drive a stack this run did not start.

## Driving conventions

- Start each recipe from the baseline plus the feature's own seed.
- Prefer ARIA roles and accessible names, then visible text. Avoid CSS classes and DOM position.
- Fire a trigger through the UI when the UI has an entry point. Use `dev\drive\fs.py set` only when the feature file names a Firestore field as the entry point.
- After a mutation, read the stored value back with `s.firestore()` or `fs.py get`, not only the screen.

## Proof and skip reporting

- Capture the user action and the resulting state, not only the final screen.
- UI proof is a screenshot plus an ARIA snapshot.
- Trigger proof is the bridge line `POST <endpoint> => 200` plus the fields the handler wrote.
- Record the feature id and entry point with every artifact. The session manifest does this.
- Report an unreachable entry point with the route tried and the missing precondition. Never count a skipped entry point as verified through another one.

## Feature entry contract

Each file starts with an H1 title and one paragraph on the user-visible behavior, who uses it, and its gates. Then exactly four H2 sections, in this order:

1. `Sub-features`: short ids, one line each.
2. `How to get to it (user POV)`: every entry point, with exact button and link text.
3. `Driving it with dev/drive`: starts with `Preconditions:`, then labeled bullets that pair each user action with how to perform it and the observable result, ending with a **Proof.** bullet.
4. `Gotchas`: traps that waste or invalidate a run. Unsettled facts start with `Unknown:`.

Keep implementation detail out, except the Firestore fields used as proof.

## Features

Status says whether the recipe has been driven live end to end on the local stack, and when.

| Feature | Covers | Status |
|---|---|---|
| [autofix-500-scan](autofix-500-scan.md) | Background batches to 500 pages through `/train_bot`, stuck-sweep retry, progress line, 50-row fix paging | VERIFIED 2026-11-19 on mathan/autofix-500-page-scan (BE 6c91c2fd7, FE 249b3f274): chain 490 to 500 with final step, stuck retry, UI 11/11 checks |
| [blocked-team-invite](blocked-team-invite.md) | Team invite to an email with its own subscription: moved to `blockedInviteEmails`, "Invite blocked" row, Remove clears it | VERIFIED 2026-11-18 on mathan/blocked-invite-remove-email + mathan/blocked-invite-row (BE 88915163c, FE 6cf0326d3) |
| [sign-in-and-dashboard](sign-in-and-dashboard.md) | Email sign-in, the websites list, a site's dashboard, the site switcher | VERIFIED 2026-10-27 on origin/main (BE 7ad8d4db1, FE de332e0f8); browser `POST /open/bots-list` served by the local backend |
| [autopilot-settings](autopilot-settings.md) | Publishing cadence, manual approval, GEO articles in the calendar; cadence change reschedules via `/train_bot` | Recipe written, not driven |
| [content-calendar](content-calendar.md) | Content Plan calendar cards, status badges, drag to reschedule, open an article | Recipe written, not driven |
| [cluster-priority](cluster-priority.md) | Drag cluster order, "Update Calendar", backend rebuild of movable slots, calendar follows | VERIFIED 2026-10-27 on origin/main (BE 7ad8d4db1, FE de332e0f8) |
| [proposal-competitor-mentions](proposal-competitor-mentions.md) | Proposal competitor chart: measured AI mentions "X of N", measuring and unavailable states | VERIFIED 2026-11-04 on mathan/proposal-measured-ai-mentions (BE fbf696cee, FE 15fe4da57) |
| [article-review-approval](article-review-approval.md) | Agency approval, client Approve and Decline on the review page, decisions copied to the keyword | Recipe written, not driven |
| [geo-connect-site-window](geo-connect-site-window.md) | GEO "Connect your site" window: Duda not injected shows paste steps, Duda injected shows "added for you" and the copy view, Webflow control | VERIFIED 2026-11-04 on mathan/geo-auto-handled-rule (BE 3a9acab1c, FE 3a95d204c) |
| [autofix-not-showing](autofix-not-showing.md) | Customer Technical SEO page: banner and group count of live fixes not showing, "Not showing yet" tag, retired reasons for moved and gone pages | VERIFIED 2026-11-10 on mathan/autofix-not-showing-status (FE 65c498847), backend origin/main (seeded fields); frontend on LOCAL_FRONTEND_PORT=3010 |
| [autofix-health-monitor](autofix-health-monitor.md) | Auto-Fix health monitor at /seo/admin/alerts: the real `/train_bot` hook computes siteFixHealth per site, queue cards, stage rows with cause, evidence and fix, Causes tab with ticket, Alert history tab | VERIFIED 2026-11-10 on mathan/autofix-health-monitor (BE 41d9dae74, FE b848429c9); run the seed before the drive, frontend on LOCAL_FRONTEND_PORT=3001 when 3000 is taken |
| [agent-onboarding](agent-onboarding.md) | Agent-led site setup (pilot): one wizard pass through the first-article pick, "Continue to personalization" hands back to the setup chat, the brief saves, finishing it starts writing in click mode and opens the article page; old pilot site keeps "Create article"; non-pilot control | VERIFIED 2026-11-13 on mathan/agent-onboarding-single-wizard (BE 3af473947, FE 58cc02eb0); old-site and control runs on FE 09925c6d0; 4 OpenAI calls in the pilot run |
| [wizard-image-direction](wizard-image-direction.md) | Setup wizard brand step: style references on the card and in the AI-generated modal; "What should change?" note, unchanged and changed; no-references and cap states | VERIFIED 2026-12-09 on mathan/wizard-image-direction (BE ee87ac41a, FE 86796dcf5); 2 note rewrites, image calls stopped at the gate |
| [growth-projection](growth-projection.md) | Pilot new-site growth card: loading copy, ready card with past line, Today and dotted +75% projection, legend toggles, projection-only card on a DataForSEO error, Continue setup | VERIFIED 2026-11-16 on mathan/growth-projection-card (BE 46930aa6f, FE 472dc8518): ready in 3.9 s with 1 DataForSEO call ($0.1356); projection_only api_error in 1.8 s with none |
| [whitelabel-edit-lock](whitelabel-edit-lock.md) | White-label settings edit lock: same user in a second tab is not blocked and takes the lock over; another user still blocks both tabs | VERIFIED 2026-11-17 on mathan/whitelabel-same-user-edit-lock (FE ef1f10c1b), BE origin/main; before run on origin/main shows the own-email banner. Set JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=C:	mp-jdk when the emulator fails with "Unable to establish loopback connection" |
| [local-seo-alex-design](local-seo-alex-design.md) | Local SEO beta in the "1b" design: Rankings default, keyword pills, Add/delete keyword, Compare, Who ranks with our row, customers from saved totals and daily fallback, Profile updates, Reviews setting and Post all, Posts switch, Listings reply, 375 px | VERIFIED 2026-11-30 on mathan/local-seo-keywords + mathan/local-seo-alex-design (BE 83dc716bd, FE 44e7440f7): 93/93 checks; maps do not render locally (no browser key) |
| [local-seo-print-maps](local-seo-print-maps.md) | Client PDF report, Local SEO: dots on the stored Stadia map (`print_map`) for keywords whose printed scans all have one, plain grid otherwise, one map credit line | VERIFIED 2026-12-09 on mathan/local-seo-pdf-map (BE 2ad9f64de, FE 7abb197bb): 8/8 checks; no vendor |
| [local-ai-answers](local-ai-answers.md) | Local SEO Rankings "AI answers for {keyword}": city table, map-coloured dots, GEO icons, client portal read-only, with Mentioned / Mentioned 1 of 2 / Not mentioned / Not checked, Also mentioned, Write for opens the modal on the city's stored question, Article planned, running and failed lines, the request after a failed check reaches `/train_bot` `[LOCAL_AI]` | VERIFIED 2026-12-07 on mathan/local-geo-by-town (BE cccacd730, FE 23ad72697): 62/62 checks; no vendor, the request's 12 DataForSEO calls blocked by the gate |
| [labs](labs.md) | My Account > Labs: switch Google Business Profile on for the agency (team doc, members' own values removed), confirm before off, guest 403, staff recorded | VERIFIED 2026-12-07 |
| [gbp-auto-post](gbp-auto-post.md) | GBP auto-post switch in settings, post result card on the article, "Last post" on the maps card | Driven 2026-11-13 on mathan/gbp-auto-post (BE 467b8fcfc, FE 55cff6fb0): 14/14 feature checks pass; run marked NOT VERIFIED only by the blocked Storage list from the article page |
