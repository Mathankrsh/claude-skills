# Content calendar

The Content Plan section of a site dashboard shows planned, written, and published articles on a calendar, five weekdays per row by default. Each item is a card with a status badge, the article title, and its keyword. The user drags a card to a future day to reschedule it, which pins it to that date, and clicks a card to open the article page. A header line shows the publishing cadence and opens the publishing settings. Any non-guest user of a site sees it once the site is past the brand-new setup state. While the setup wizard's keyword strategy is still being applied, a loading card replaces the calendar.

## Sub-features

- `cal-view` shows the calendar for the current month, or the "Mid-" month view after mid-month.
- `cal-states` shows a badge per item: Scheduled, Manual, Locked, Published, Overdue, Pending, Ready to Publish, Awaiting Publishing, Writing, Declined, Publishing, Publish Error, Click to review.
- `cal-reschedule` drags a card to a future day; the item gets that date and a manual pin.
- `cal-open` opens the article page from a card's title or keyword.
- `cal-nav` moves between months with the previous, "Today", and next controls, and toggles "Show weekends".
- `cal-list` switches to the List view with the Scheduled, Pending, Published, Overdue, and Declined filters.
- `cal-settings` opens "Publishing Settings" from the cadence line.

## How to get to it (user POV)

- Site dashboard `/seo/dashboard?bot_id=<id>`, section titled "Content Plan" below the performance sections. Add `#content-plan` to the URL to scroll straight to it.
- In the section header: the search button "Find an article", "Add New", the link "Keyword Strategy", and the link "GEO Strategy".
- Calendar header: the month title such as "October 2026" or "Mid-October 2026", the previous-month and next-month arrows (titles "Previous month" and "Next month"), the button "Today", the "Show weekends" switch, and the "Calendar" and "List" buttons.
- Cadence line under the header, for example "Publishing weekly (4x/month)". Clicking it opens "Publishing Settings".
- On each card: the handle titled "Drag to reschedule", the status badge, and two links to `/seo/article/?keyword=...&bot_id=...&keyword_id=...&contentView=calendar`, one with the title and one with the keyword.
- A day with more than two items shows "+N more" to expand it.
- `/seo-performance` renders the same calendar data for self-serve users. Not covered here.

## Driving it with dev/drive

Preconditions:

- Baseline stack and base seed. `local-test-bot-001` has `autoPublishEvery: 7`, so the calendar uses real dates.
- Feature seed `seeds/content-calendar.py`. It writes `bots/local-test-bot-001/keywords/zz-verify-cal-planned` (`status: "added"`, `plannedDate` the next weekday at least two days ahead), `zz-verify-cal-pinned` (`status: "added"`, `pinnedDate: true`, a later weekday), and `zz-verify-cal-published` (`status: "published"`, `publishDone` today). Run it on the same day as the drive.
- No `-TestBotIds` change. Keyword writes on `local-test-bot-001` go to `/enrich-keyword`, which the bridge skips.

What makes a keyword appear, from the calendar queries:

- Planned items: `status` in `added` or `crawled`, `plannedDate` a Firestore timestamp inside the window of three months back to three months ahead. With cadence off, every keyword with a `plannedDate` loads and unpinned ones are spread across the next working days.
- Written items: `status` in `written` or `publish_requested`, with `articleDone` or `plannedDate` in the window.
- Published items: `status: "published"` with `publishDone` in the window.
- Items with a non-empty `secondaryTo` are hidden. `isTopic` is not part of the calendar query.
- The display date is `publishDone`, else `plannedDate`, else `articleDone`, grouped by its UTC calendar day.

Steps:

- **Open the calendar.** How: `/seo/dashboard?bot_id=local-test-bot-001#content-plan`. Result: "Content Plan", the cadence line "Publishing weekly (4x/month)", the "Calendar" and "List" buttons.
- **See item states.** Result: the card "ZZ Verify Planned Article" has the badge "Scheduled", "ZZ Verify Pinned Article" has "Manual", and "ZZ Verify Published Article" has "Published" and no drag handle.
- **Reschedule.** How: drag the "Drag to reschedule" handle of "ZZ Verify Planned Article" onto the day label of a later weekday, for example "Oct 30". Result: the card moves to that day and shows "Manual". Firestore: `bots/local-test-bot-001/keywords/zz-verify-cal-planned` reads `plannedDate` at `01:00:00Z` on the target day, `pinnedDate: true`, `manualPinnedByEmail: "test@adaptify.dev"`, and a `manualPinnedAt` timestamp.
- **Open publishing settings.** How: click "Publishing weekly (4x/month)". Result: the modal "Publishing Settings" opens. The recipe reloads the page to close it.
- **Switch to List.** How: click the button "List". Result: the URL gets `contentView=list` and the label "Articles:" shows with the filter buttons.
- **Open an item.** How: back on the calendar, click the link "ZZ Verify Planned Article". Result: URL `/seo/article/?keyword=zz%20verify%20planned%20topic&bot_id=local-test-bot-001&keyword_id=zz-verify-cal-planned&contentView=calendar`.
- **Proof.** Screenshots `calendar`, `rescheduled`, `publishing-settings`, `list-view`, `article-open`. Read-back of `plannedDate`, `pinnedDate`, and `manualPinnedByEmail` on `zz-verify-cal-planned`.

## Gotchas

- The Content Plan section mounts lazily, about 9.5 seconds after load or when scrolled into view. The `#content-plan` hash forces it. Then the calendar shows skeleton cards until all four keyword listeners return a server snapshot, or 30 seconds pass.
- After the 15th or so of the month, the default view is "Mid-<Month>": the current week plus 35 days. Items earlier in the month need the previous-month arrow. Weekends are hidden unless today is a weekend or the user turns on "Show weekends".
- Drops are refused on today and on past days. The target must be a later day than the end of today.
- The drop writes `plannedDate` at 01:00 UTC on the local day, so the stored date can look one day off in a UTC readout for far-west time zones.
- Drag and drop uses react-dnd's HTML5 backend. Unknown: whether Playwright's `dragTo` from the handle fires the native drag events reliably in headless Chrome. If the write does not land, retry with `--headed` or a manual mouse down, move, and up.
- A pinned item shows "Manual" only while its status would be "Scheduled" or "Publish Error". An item that needs approval shows "Pending" instead.
- A past `plannedDate` on a planned item shows "Overdue" and adds a red count next to the month title, which links to the list's Overdue filter. The seed avoids this.
- With `isRescheduling` set on the bot, an overlay "updating content plan" covers the grid. With `clusterPlanning.status: "starting"` and a future `expiresAt`, a banner "Updating content plan" shows.
- Ctrl or Cmd held over a card shows a delete button. Its confirm permanently deletes the keyword. Do not hold modifiers during a drive.
- Unknown: what the article page shows for a planned keyword with no article yet. The drive checks only the URL.
- Rescheduling on a bot that is not a local test bot fires `/enrich-keyword` for the keyword write. Unknown: whether that handler does work for a `plannedDate` change.
