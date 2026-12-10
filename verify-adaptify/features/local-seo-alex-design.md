# Local SEO redesign (Aleksandar's "1b" design)

An agency with the Google Business Profile beta opens Local SEO and lands on Rankings: up to 3 tracked keywords with their average position, the map of a scan with a date picker and Compare with, average position and top 5 share, Who ranks with its own business always listed, the monthly next scan date, and customers from Google. Profile, Reviews, Posts and Listings tabs follow, with waiting counts on Profile and Reviews. Accounts without the beta keep the old page.

## Sub-features

- `rankings-default`: Rankings is the landing tab; no Overview tab.
- `keywords`: pills with averages, switch keyword, Add keyword from a suggestion (writes `localSeoKeywords` and `runLocalHeatmapKeywords`), Stop tracking.
- `compare`: date picker, Compare with, two maps with the earlier scan on the left.
- `who-ranks`: every competitor the scan kept (up to 10) by average, in a list that scrolls in about six rows; our row placed by its own average and always in view (pinned at the bottom when below the visible rows, in place when among them).
- `customers`: Customers from Google from saved run totals, or the daily series; the subtitle names the scan dates it compares.
- `profile`: Google-style card with the stored logo beside the name and the stored photos, On Google now / With updates, health with updates, Update on Google, Update all.
- `reviews`: reply setting (`gbpConnection.reviewReplies`), Edit + Post reply, Post all.
- `posts`: auto-post switch (`gbpConnection.gbpAutoPost`) and the posted list, each post with its article's header image (https only) or the icon.
- `listings`: live count, directories, team note, Reply to our team (`directoryListings.agencyReply`).

## How to get to it (user POV)

Sites list, a site's dashboard, then Local SEO (`/seo/maps?bot_id=<id>`). Tabs: Rankings, Profile, Reviews, Posts, Listings. "Add keyword" sits after the keyword pills; "Compare with…" sits on the map.

## Driving it with dev/drive

Preconditions: Needs: no vendor, all routes. Seed `seeds/local-seo-polish.py` (the recipe runs it; it runs `seeds/local-seo-alex-design.py` first, then adds a logo, 3 photos, a header image on the posted article, 10 competitors on the newest emergency scan and 6 on the older one). GET `/gbp/insights` and POST `/gbp/drafts/*` are answered by the recipe.

- **Rankings.** Open `/seo/maps?bot_id=zz-verify-gbp-bot`. Rankings is selected; pills show 10.9 and 12.9; Who ranks lists all 7 rows in a scrolling list with our 7th row pinned at the bottom; the map column ends level with the side column (no gap), also in compare view; the Customers subtitle names both scan dates; "Checked every month · next <latest + 30 days>".
- **Compare.** Pick a date in "Compare with": two date pickers, KPI "from 14.9", customer actions 28 → 40 from saved totals.
- **Add and delete a keyword.** Add keyword, click the "roof leak repair" suggestion: "Scanning" shows; Firestore has 3 keywords and `runLocalHeatmapKeywords: ["roof leak repair"]`. Stop tracking it: back to 2.
- **Who ranks scroll.** On "emergency roof repair" our row reads 11+ under 10 competitors and stays in view at the top, middle and end of the list. Its older scan puts our row 4th, in place, highlighted.
- **Profile, Reviews, Posts, Listings.** Each action's request body or Firestore field is read back.
- **Proof.** `manifest.json` with every check, screenshots per step, the Firestore lines the recipe logs.

## Gotchas

- The local stack has no Google Maps browser key, so the maps show "Google Maps is unavailable". The date pickers, KPIs and lists still prove the logic; the pins and the drilldown card do not render. To time the Maps download, set `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_API_KEY` to a dummy value in the shell before `just verify-up`: the script downloads, Google shows its key error inside the map, and nothing is billed.
- The bot carries `dontTrigger: true`, so an added keyword stays in "Scanning": `/train_bot` returns before the heatmap handler and no scan runs.
- Unknown: how the page reads with a real backend scan arriving while it is open.
