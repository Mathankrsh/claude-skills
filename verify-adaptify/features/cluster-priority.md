# Cluster priority (drag reorder rebuilds the calendar)

On the Keyword Strategy page, the user drags keyword clusters into a new order. The order saves at once. When the drag changes which clusters are in the top 3, a card "Priority order saved" asks the user to click "Update Calendar". That click asks the backend to rebuild the movable future calendar slots so the top 3 clusters get about 30%, 20% and 10% of the slots, while pinned, published, secondary, synonym, manually unscheduled and paused-cluster articles stay where they are. Agency and direct users use it on any site they own. There is no plan or beta gate on the page. A site with content set to Disabled (`autoPublishEvery` false or 0) saves the order but gets no rebuild.

## Sub-features

- `cp-order` drag a cluster in the "Clusters in Content Plan" list; the visible order saves to every cluster head.
- `cp-drag` the drag itself, with a blue divider line where the cluster will land.
- `cp-apply` the "Priority order saved" card and its "Update Calendar" button, shown only when the top 3 changed.
- `cp-reshuffle` the backend rebuild of the movable future slots by the 30/20/10 share.
- `cp-protected` pinned keywords and cluster heads keep their dates; heads never get one.
- `cp-calendar` the dashboard calendar shows the new mix.
- `cp-paused` paused clusters sit under "Paused Clusters" and cannot be dragged or dropped onto.

## How to get to it (user POV)

- Route `/seo/settings/keywords?bot_id=<id>`. Browser title "Manage Keyword Clusters", page title "Keyword Strategy".
- Site dashboard `/seo/dashboard?bot_id=<id>`: the link "Keyword Strategy" next to "Add New" opens the page.
- On the page: the left list has the heading "Clusters in Content Plan", then one row per cluster with a grip icon and the cluster name, then "Paused Clusters" when any are paused. Drag a row up or down. A blue line shows the drop spot.
- After a drag that changes the top 3, a card at the bottom right shows "Priority order saved" and "Update the content calendar to prioritize your top clusters." with the button "Update Calendar". While it saves, the button reads "Updating Calendar".
- Calendar result: site dashboard, calendar view (the default), or `/seo/dashboard?bot_id=<id>&contentView=calendar`. Each article card links to `/seo/article/?keyword=...&keyword_id=<id>&contentView=calendar`.

## Driving it with dev/drive

Preconditions:

- Needs: no vendor, all routes. Start with `just verify-up <ref>` and its defaults. On 2026-10-27 the gate blocked Customer.io tracking, Apify, and a Selenium crawl of the seeded site during this drive, and the feature still passed.
- Feature seed `seeds/cluster-priority.py`. It creates `bots/zz-verify-cp-bot` (daily cadence `autoPublishEvery: 1`, `autoPublishHourUtc: 12`, no `dontTrigger`) and five active cluster heads in this order: Water Heater Repair, Drain Cleaning, Leak Detection, Sump Pump, Gas Line Repair. Heads carry `isTopic: true`, `keyword` equal to `topic_cluster`, `topic_potential_user_override` 10000 down to 9996, and `clusterPlannedUntil` 30 days ahead. Children carry `isTopic: false`, the exact cluster name in `topic_cluster`, `status: "added"`, a `title`, `searchIntent`, `potential`, `semrushSkipped: true`, and `dontTrigger: true`. Ten children have a future `plannedDate` (Water Heater 3, Drain 2, Leak 3, Gas Line 2). Sump Pump has 4 undated children with potential 50, 45, 40, 35. One pinned Water Heater child `zz-verify-cp-a-pin` has `pinnedDate: true` and a future `plannedDate`.
- Keep `zz-verify-cp-bot` out of `-TestBotIds`. The default list holds only `local-test-bot-001`, so the default start works. The rebuild needs `/train_bot` to run for this bot.
- The running stack must serve the code under test. `just verify-up <ref>` puts clean worktrees at the ref.

Steps:

- **Look at the calendar first.** How: `/seo/dashboard?bot_id=zz-verify-cp-bot`. Result: the calendar has no card for a Sump Pump keyword. Firestore: none of `zz-verify-cp-d-1` to `d-4` has `plannedDate`.
- **Open the page.** How: `/seo/settings/keywords?bot_id=zz-verify-cp-bot`. Result: "Clusters in Content Plan" and the rows in seed order Water Heater Repair, Drain Cleaning, Leak Detection, Sump Pump, Gas Line Repair.
- **Drag Sump Pump to the top.** How: drag the row with the exact text "Sump Pump" onto the top edge of the row "Water Heater Repair". Result: the order reads Sump Pump, Water Heater Repair, Drain Cleaning, Leak Detection, Gas Line Repair. Firestore: `topic_potential_user_override` on the heads reads Sump Pump `10000`, Water Heater `9999`, Drain `9998`, Leak `9997`, Gas Line `9996`. The bot has no `rescheduleWithPriority` yet.
- **Ask for the rebuild.** How: in the card "Priority order saved", click the button "Update Calendar". Result: the card closes. Firestore: `bots/zz-verify-cp-bot.rescheduleWithPriority` gets a server timestamp, the bridge logs `POST /train_bot => 200`, the backend logs `[CLUSTER_PRIORITY] Cluster priority reshuffle triggered ... (attempt 1/5)` and `Reshuffle complete`. Then `rescheduleWithPriority`, `rescheduleWithPriorityAttempts` and `isRescheduling` are absent and `lastRescheduledAt` is set.
- **Check the rebuilt slots.** How: `python dev/drive/fs.py list bots/zz-verify-cp-bot/keywords --limit 30` or read each id. Result: exactly 10 non-pinned children have `plannedDate`: Sump Pump 3 (`d-1`, `d-2`, `d-3`; `d-4` stays undated), Water Heater 2, Drain 1, Leak 2, Gas Line 2. The earliest of those dates belongs to a Sump Pump child. `zz-verify-cp-a-pin` keeps `pinnedDate: true` and its seeded `plannedDate`. No head has `plannedDate`.
- **See it on the calendar.** How: `/seo/dashboard?bot_id=zz-verify-cp-bot`. Result: the calendar now has a card linking to `keyword_id=zz-verify-cp-d-1`.
- **Fire the backend alone, without the UI.** How: `python dev/drive/fs.py set bots/zz-verify-cp-bot '{"rescheduleWithPriority": "now"}'`. Result: the same backend log lines and cleared fields. This proves the backend path only, not the drag.
- **Proof.** Screenshots `calendar-before`, `keywords-before-drag`, `priority-order-saved`, `calendar-after`. Read-backs of the five head overrides, the per-cluster `plannedDate` counts 3/2/1/2/2, the pinned keyword's unchanged date, cleared `rescheduleWithPriority` and `isRescheduling`, and a set `lastRescheduledAt`. Bridge and backend log lines for `/train_bot` and `[CLUSTER_PRIORITY]`.

## Gotchas

- The "Update Calendar" card shows only when the set of the first 3 content-plan clusters changes. A drag below position 3 saves the order and may instead write `moveKeywordClusterToContentPlan` or `unscheduleCluster` on the dragged head. Those fire `/enrich-keyword`, which can call vendors.
- The drag alone never writes `rescheduleWithPriority`. Skipping the "Update Calendar" click leaves the calendar unchanged.
- For bots in `LOCAL_TEST_BOT_IDS` (default `local-test-bot-001`) the bridge skips this `/train_bot` event. The rebuild then never runs and the token stays set.
- Each of the top 3 clusters needs enough article-ready ideas: status added, crawled or written, a real `title`, and one of `searchIntent`, `intent`, `articleFormat`, `funnelStage`, `suggested_titles`, `synonyms_list` or `articleAdded`. A shortfall calls the article planner and the keyword top-up vendors. With vendors `none` that fails, the backend re-arms the token, and after 5 attempts it logs `GAVE_UP` and clears it. The seed avoids this.
- Rest clusters need enough planned ideas too. If a rest cluster runs out, the leftover slots drain to the top cluster first and the per-cluster counts change.
- The page auto-activates clusters on visit when fewer than 4 are active (`clusterPlannedUntil` in the future or `moveKeywordClusterToContentPlan` set). That write fires `/enrich-keyword` even for local test bots. Keep at least 4 heads active in any seed.
- Children without `semrushSkipped: true` (or with type other than `semrushKeyword`) make the cluster panel write `enrichSemrushData`, which queues vendor enrichment.
- `dontTrigger` on the bot doc stops every `/train_bot` branch. Never leave it set on this bot. The seed's two bot writes can arrive as one event; if the first write is missed, the bridge sees a new site and runs onboarding. Reseed only with the bridge idle.
- `isRescheduling` is a lock that blocks other reschedules for up to 27 hours. A crashed run can leave it set. Clear it before a rerun.
- Rapid repeat drags: a newer token wins and an older run does not clear it. Wait for `rescheduleWithPriority` to clear between runs.
- The UI matches cluster names exactly to `topic_cluster`. Lowercase children under a title-case head show an empty cluster panel, even though the backend still matches them.
- Unknown: which day the first rebuilt slot lands on (today at `autoPublishHourUtc` or tomorrow). The recipe checks order, not the exact date. Near a month end the calendar may need the next-month arrow.
- Unknown: whether Playwright `dragTo` drives react-dnd's HTML5 backend on every Chrome build. The recipe falls back to stepped mouse moves.
