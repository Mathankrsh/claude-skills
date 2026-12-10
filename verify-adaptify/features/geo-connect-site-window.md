# GEO "Connect your site" window

On the GEO performance page, the "Connect your site" window shows a site owner how to put the Bing verification tag on their site. When the tag was really added for them (a Duda or Shopify inject, or the WordPress plugin confirmed), it says so and shows the tag to copy. Otherwise it shows the paste steps, the tag, and a check action. A Duda or Shopify platform alone does not count as "added". Agencies and their clients see it for any site that has a Bing tag and no citation data yet.

## Sub-features

- `duda-pending`: Duda site, tag never added automatically; paste steps, tag, and check action.
- `duda-auto`: Duda site with `bingMetaTagAutoInjected`; "We added this tag to your site for you. Nothing to paste." plus the installed-tag copy view.
- `manual`: Webflow site, tag not confirmed; paste steps as before (control).

## How to get to it (user POV)

- GEO performance page `/seo/geo-performance?bot_id=<botId>`, the citation setup banner button ("Complete setup" or "Review setup").
- Deep link `/seo/geo-performance?bot_id=<botId>&openSnippet=1`. For a Duda site `openSetup=1` opens the automatic-setup window instead, unless the tag is confirmed.

## Driving it with dev/drive

Preconditions: Needs: no vendor, all routes. Base seed. The recipe sets each state on `local-test-bot-001` with `seeds/geo-connect-site-window.py <state>` before it opens the page.

- **duda-pending.** Seed `duda-pending`, open the deep link. The window shows "Not installed yet", "Instructions for Duda", the tag with TESTCODE123, and "Check installation", and no "added for you" line.
- **duda-auto.** Seed `duda-auto`, open the deep link. The window shows the "added for you" line and "Your installed verification tag" with TESTCODE123, and no "Not installed yet" or "Check installation".
- **manual.** Seed `manual`, open the deep link. The window shows "Not installed yet", "Instructions for Webflow", the tag, and "Check installation", and no "added for you" line.
- **Proof.** One screenshot and ARIA snapshot per state, and the state fields read back from Firestore (`publishParams.platform`, `bingMetaTagAutoInjected`, `searchConsoleVerificationTagsHtml`).

## Gotchas

- The bridge skips `/train_bot` for `local-test-bot-001`, so seeding Duda credentials there does not start the backend re-queue. On any other bot, a Duda credential write queues Bing setup.
- Platform steps replace the generic "Copy the code snippet below." list, so assert the "Instructions for <platform>" heading.
- The window only opens while the page has no citation data and the bot has a tag.
