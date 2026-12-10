# GBP auto-post

An agency with the GBP beta (`gbpBeta` on the user or a team) turns on "Auto-post new articles to this profile" per site in the Google Business Profile settings modal. Each article that then goes live is posted once to the site's linked Business Profile. The article page shows a "Google Business Profile" card with the result, and the maps profile card shows "Last post".

## Sub-features

- gbp-switch: the auto-post switch in the settings modal, shown only for a connected profile.
- gbp-article-card: the post result on the article page, posted or failed.
- gbp-last-post: "Last post" on the maps page profile card.

## How to get to it (user POV)

- Settings, then the "Google Business Profile" row, opens the modal. The switch sits under the linked profile.
- Open a published article. The card sits under "Share on Social Media" in the right column.
- Local SEO, at `/seo/maps`. The profile card is at the top.

## Driving it with dev/drive

Preconditions: Needs: no vendor, all routes. The base seed is loaded. The recipe runs `seeds/gbp-auto-post.py`, which creates `bots/zz-verify-gbp-bot` with a connected profile and two published articles. kw-1 is posted, and kw-2 failed with `account_revoked`.

- **Switch.** Open settings for the bot, click the Google Business Profile row, and click the switch off and back on. The switch shows the stored state, and `gbpConnection.gbpAutoPost` reads back false, then true.
- **Article card.** Open kw-1. It shows "Posted to Google Business Profile" and "View on Google". Open kw-2. It shows "Not posted to Google: reconnect the Business Profile in Settings."
- **Maps card.** Open `/seo/maps?bot_id=zz-verify-gbp-bot`. The profile card shows "Last post ...".
- **Proof.** Screenshots for each step and the Firestore readback of `gbpConnection.gbpAutoPost`. The actual posting is backend-only and has its own tests.

## Gotchas

- The article page's image uploader lists production Firebase Storage, which the session blocks. That alone fails the run's production check.
- The settings modal shows "Connected Google accounts could not be loaded" on the local stack, because the `/gbp/accounts` request never reaches the local backend. Unknown: why.
- On Windows, the Firestore emulator can crash with `NoClassDefFoundError: LegacySystemExit` after a Unix-socket pipe error. Start the stack with `JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=C:\tmp\jdkuds`.
