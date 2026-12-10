# Agent-led site setup

For pilot viewers (a verified email on the fixed pilot list, checked by `canUseAgentOnboarding` in the frontend and `ONBOARDING_PILOT_EMAILS` in the backend), a new site they created opens the setup chat in the sidebar on the dashboard. The agent greets in one line and posts a setup card whose "Continue setup" opens the wizard. The wizard runs once, through the first-article pick. "Continue to personalization" saves the pick and hands back to the agent for the editorial brief. Finishing the brief completes setup, starts writing the picked article in click mode, and opens the article page. Pilot progress is one segment per wizard screen with "N of M done". Everyone else keeps today's wizard: "Create article", "Finish setup without this article", and the single percent bar.

## Sub-features

- aosw-open: the dashboard opens the setup chat with a one-line greeting and the setup card.
- aosw-pick: "Continue setup" opens the wizard at the pick; the header shows segments and "N of M done"; the pick button reads "Continue to personalization" and "Finish setup without this article" is gone.
- aosw-approve: the approval writes `pickApprovedAt`, `setupReadyAt` and `articlePreview.completedAt`, closes the wizard, and the agent starts the brief in the setup chat.
- aosw-finish: the agent's `finish_brief` writes `briefCompletedAt`, `articlePreview.acceptRequestedAt`, `articlePreview.completedAt` and `setupWizard.completedAt`; the backend logs one `[FIRST_ARTICLE] accept ... mode=click`; the page opens `/seo/article/?...keyword_id=<pick>`.
- aosw-old: an older pilot site (brief done, no pick approval) offers "Pick your first article", and its pick screen keeps "Create article".
- aoc-control: a non-pilot viewer keeps "Create article", "Finish setup without this article" and the percent bar, and writes no agent fields.

## How to get to it (user POV)

- Dashboard of a new site still in setup: the setup chat opens on its own.
- In the setup chat, the card buttons "Continue setup" and, on older pilot sites, "Pick your first article".
- On the pick screen, "Continue to personalization" (pilot) or "Create article" (everyone else).
- The agent composer ("Ask Adaptify") for brief answers.

## Driving it with dev/drive

Preconditions: Needs: `anthropic,openai` (the local agent runtime is OpenAI), all routes. Launch with seed `seeds/agent-onboarding-single-wizard.py` on a fresh emulator (`just local-reset`). It writes `bots/demo_site` without `dontTrigger`, `autoPublishEvery: 0`, every step before the pick done, a ready pick `kw-pick`, and the pilot Auth user `mathanbuilds@gmail.com` / `pilot-local-123` with `emailVerified`.

- **Control first.** As `test@adaptify.dev` (no `DRIVE_EMAIL`), run `agent-onboarding-control` while the seed is fresh. The wizard opens at the pick with "Create article", "Finish setup without this article" and `aria-label="Setup progress: N%"`.
- **Pilot.** Set `DRIVE_EMAIL=mathanbuilds@gmail.com` and `DRIVE_PASSWORD=pilot-local-123`, run `agent-onboarding-single-wizard`. Open, pick, approve, then one message "Looks good, save it." (one follow-up at most).
- **Old site.** Rerun the seed with `--old-pilot`, then the same recipe with `AO_PHASE=old`. "Create article" writes `completedAt` and `acceptRequestedAt`.
- **Proof.** Screenshots per step, the bot fields read back, `POST /agent-thread => 200` in the bridge log, and `[FIRST_ARTICLE] accept bot=demo_site ... mode=click` in `backend.log`.

## Gotchas

- `test@adaptify.dev` is not on the pilot list. Without `DRIVE_EMAIL` the pilot recipe fails at its first check.
- Approving the pick sets `articlePreview.completedAt`, which makes every wizard step done. Before FE 58cc02eb0 that turned the site's setup state to HIDDEN, so the sidebar left the setup chat for the dashboard chat right after the approval, and the brief reply was only in the setup thread. The recipe checks the sidebar header "Set Up This Website" after the approval for this reason.
- Reseeding while the bridge runs fires `/train_bot` on `demo_site`; the egress gate blocks its crawl and vendor calls.
- Agent replies are real model output; recipes assert stored fields, not wording.
- The seed's `kw-pick` cluster head is not found by the accept handler, which logs `accept_own_cluster` and makes the pick its own cluster. Harmless for this drive.
