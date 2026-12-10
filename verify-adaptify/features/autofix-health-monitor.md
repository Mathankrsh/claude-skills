# Auto-Fix health monitor

An Adaptify admin opens the Auto-Fix health monitor to see which sites have Auto-Fix problems and whose move each one is. Every site sits in one queue: "Our bugs", "Customer action", "Can't tell", or "Healthy". A site's detail shows the cause, the evidence, and the next step. The backend computes each site's health doc, `siteFixHealth/<botId>`, from the `/train_bot` hook when the bot's Auto-Fix fields change. Gate: admin only, through the `role: admin` custom claim on the signed-in token.

## Sub-features

- `ah-health-docs`: the `/train_bot` hook writes one `siteFixHealth` doc per site, with the right queue and stage cause.
- `ah-sites`: the "Auto-Fix health" heading, four queue cards, and a site list with our bugs on top.
- `ah-detail-ours`: our bug shows the cause title, the expected value as evidence, "Copy log search", "Open failing page", and the saved ticket link.
- `ah-detail-customer`: a customer cause shows what the block page said and a "Copy message" button.
- `ah-detail-cant-tell`: a site we could not read waits on Install, and the site is not counted as missing fixes.
- `ah-causes`: the Causes tab lists cause codes, and picking one filters the Sites tab.
- `ah-history`: the "Alert history" tab keeps the old alert list with its "Open" tab.

## How to get to it (user POV)

- Sign in as an admin and open `/seo/admin/alerts`. The Sites tab opens first.
- Pick a queue card or a site row to open its detail.
- Choose the "Causes" or "Alert history" tab at the top.

## Driving it with dev/drive

Preconditions: Needs: no vendor. Run `article-writer-cloud-repo\venv\Scripts\python.exe .claude\skills\verify-adaptify\features\seeds\autofix-health.py` before `just drive`, because the session's token must carry the admin claim the seed adds. The seed needs the base seed. It writes four bots with a quiet first write and then an Auto-Fix update, so the bridge delivers `/train_bot` for each: `zz-health-ours` (Our bugs), `zz-health-customer` (Customer action), `zz-health-unsure` (Can't tell), and `zz-health-ok` (Healthy). It also saves a ticket link on `siteFixCauses/show.not_showing`. Drive with `just drive autofix-health temp\<ticket>\verify\autofix-health`.

- **Health docs.** No user action. The recipe polls `siteFixHealth/<botId>` for the four bots for up to 2 minutes. Queues read `us`, `customer`, `unknown`, `healthy`. The unsure site's Install cause is `install.unreadable`, and its `hurts` is `false`.
- **Sites tab.** Open `/seo/admin/alerts`. The heading "Auto-Fix health" shows, with queue cards "Our bugs", "Customer action", "Can't tell", and "Healthy". "ZZ Health Ours" is the first row in the list.
- **Our bug.** Click the "ZZ Health Ours" row. The detail shows "Fixes do not show where our script runs", the evidence "A red barn at dusk", a "Copy log search" button, an "Open failing page" link, and the "Ticket link" field set to `https://example.com/ticket/alt-not-showing`.
- **Customer cause.** Click the "ZZ Health Customer" row. The detail shows "The site's firewall refuses our crawler", a "Copy message" button, and evidence that names "Sucuri Website Firewall".
- **Can't tell.** Click the "ZZ Health Unsure" row. The detail shows "We could not read the homepage to check the install", and the Show stage says it waits on Install.
- **Causes tab.** Choose "Causes". The table lists `show.not_showing`. Click it, and the Sites tab shows a "Cause: " filter.
- **Alert history.** Choose "Alert history". The "Open (n)" tab shows.
- **Proof.** Screenshots `sites-overview`, `detail-our-bug`, `detail-customer`, `detail-cant-tell`, `causes`, and `history`, plus the four `siteFixHealth` readbacks.

## Gotchas

- Run the seed before the drive, not inside it. A claim added after sign-in is not on the session's token, so the session is not an admin.
- The seed writes each bot with `dontTrigger: true` first. A brand-new bot runs the new-site flow, fails DNS on the made-up domains, and marks the site deleted.
- Alert emails are blocked by the egress gate and logged. That is expected, not a failure.
- When port 3000 is taken, run the frontend on `LOCAL_FRONTEND_PORT=3001` and pass the same variable to `just drive`.
- The recipe id is `autofix-health`, not the feature file name.
