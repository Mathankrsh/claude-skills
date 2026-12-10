# Sign in and website dashboard

An agency user signs in with email and password and lands on `/seo/dashboard`, the portfolio page that lists their websites under "Your websites". Opening a site shows its website dashboard: a "Website Overview" card with a configuration checklist and setup card, then the SEO Performance, GEO Performance, and Content Plan sections. The header holds a site switcher that lists every site the user can open. Any signed-in, paid, non-guest user sees this. A user whose team role is `self-serve` is redirected to `/seo-performance` instead. A brand-new site with no Search Console, no content cadence, no backlinks, and no published articles sees placeholders instead of the data sections until it is set up.

## Sub-features

- `dash-login` signs in with email and password and lands on `/seo/dashboard`.
- `dash-portfolio` lists the user's websites on `/seo/dashboard` with name and URL.
- `dash-open-site` opens one site's dashboard at `/seo/dashboard?bot_id=<id>`.
- `dash-overview` shows the Website Overview card, checklist, and setup card for a site in progress.
- `dash-switcher` switches between sites from the header switcher.
- `dash-blocked` shows setup placeholders for a brand-new, untouched site.

## How to get to it (user POV)

- Route `/seo/login`. Click the button "Log in using Email", fill the field with placeholder "yourname@company.com" and the field labeled "Password", click "Log In". The app routes to `/seo/dashboard`.
- The Adaptify logo in the header links to `/seo/dashboard` from any signed-in page.
- On `/seo/dashboard`, the heading "Your websites" sits above one row per site. Each row is a link to `?bot_id=<id>` with the site name and its URL. The button "Add Websites" links to `/seo/add-websites`.
- On a site dashboard, the header switcher shows the current site's name and URL. Clicking it opens a list of links, one per site, each pointing to `/seo/dashboard?bot_id=<id>`, plus "Add Websites".
- On a site dashboard, the Website Overview card has the buttons "Site Plan" (to `/seo/settings/manage-site-plan`) and "Website Settings" (to `/seo/settings`), and the card "Technical SEO Audit".

## Driving it with dev/drive

Preconditions:

- Baseline stack and base seed. The session signs in by itself before the recipe runs.
- Feature seed `seeds/sign-in-and-dashboard.py`, passed as `-ExtraSeedScript` or run after the stack is up. It adds `bots/zz-verify-switch-bot`, "ZZ Verify Second Site", owned by the same user, with `dontTrigger: true`.
- No `-TestBotIds` change. Nothing here needs `/train_bot`.

Steps:

- **Sign in.** The session does it: `/seo/login`, button "Log in using Email", placeholder "yourname@company.com", label "Password", button "Log In". Result: URL matches `/seo/dashboard`.
- **See the portfolio.** How: stay on `/seo/dashboard`. Result: heading "Your websites", and a link whose text contains "Local Test Site" and "https://example.com".
- **Open the seeded site.** How: click the link containing "Local Test Site". Result: URL has `bot_id=local-test-bot-001`. The page shows "Website Overview", "Configuration checklist:", the buttons "Site Plan" and "Website Settings", "Technical SEO Audit", and the setup card "Set up the client's website". Firestore: `bots/local-test-bot-001` reads `status: "ready"` and `autoPublishEvery: 7`.
- **Switch sites.** How: click the header switcher (the box showing "https://example.com"; its stable hook is `[data-perf="seo-company-switcher"]`), then click the link "ZZ Verify Second Site". Result: URL has `bot_id=zz-verify-switch-bot`, the switcher shows "ZZ Verify Second Site".
- **See a brand-new site.** Result on the second site: no "Website Overview" title, and the placeholder "Content Plan" with the text "Your keyword clusters and scheduled articles will show up here once content is set up."
- **Proof.** Screenshots `portfolio`, `site-dashboard`, `switcher-open`, `second-site`. Read-back of `bots/local-test-bot-001` `status` and `autoPublishEvery`, and `bots/zz-verify-switch-bot` `companyName`.

## Gotchas

- The base seed bot has `botName` "Local Test Site" but no `companyName`. The portfolio rows show `companyName || botName`, but the header switcher shows only `companyName`, so its name line is blank for `local-test-bot-001`. Match the switcher by its URL text.
- A site with `autoPublishEvery` set counts as configured, so `local-test-bot-001` is in the PROGRESS posture and shows the full dashboard. A bot with no cadence, no `publishParams`, no Search Console, no backlink setup, and `nrArticles` 0 is BLOCKED and shows placeholders.
- The data sections below the overview mount lazily: on scroll into view, or after 5 to 9.5 seconds idle. Wait for text, not for the first paint. Add `#content-plan` or `#performance` to the URL to force one.
- The portfolio list comes from the backend `POST /open/bots-list` with `queryType: "homepage"`, which serves a materialized copy per user. The backend must be up and must verify the Auth emulator token.
- Unknown: whether a stale materialized homepage copy from an earlier run hides a newly seeded bot from the portfolio and the switcher until the background refresh runs. If "ZZ Verify Second Site" is missing, check `backend.log` for `[materialized]` lines.
- Unknown: the base seed stores `stepsSeen` as an empty array, and the dashboard writes `stepsSeen.dashboardVisit` with a dotted-path update. That write may fail on an array parent. Do not use it as proof.
- A `paidUser` value is required. Without it, the dashboard opens the upgrade modal over everything.
- The switcher lives in a `hidden md:flex` container. It is not visible below the `md` breakpoint. Keep the session's 1440 px viewport.
- No vendor calls on this path.
