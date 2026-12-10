# Autopilot settings (Automated SEO + GEO Content)

The page "Automated SEO + GEO Content" lets an agency user choose how often Adaptify writes and publishes articles for one site, whether each article needs manual approval before publishing, and whether GEO articles join the content calendar. A cadence change makes the backend rebuild the site's content calendar. The full page appears only when the site has Search Console connected and one-click publishing set up; otherwise it shows a setup prompt instead of the controls. The same controls also open as the "Publishing Settings" modal from the dashboard, where the Search Console and publishing gates do not apply. The Boost cadence needs a paid content boost plan. Admin-only controls (publish hour, rate-limit override, force autoplanning, reset calendar) show only in admin impersonation, not for the test user.

## Sub-features

- `ap-cadence` picks the content frequency: Disabled, Weekly, Regular, Daily, or Boost.
- `ap-enable-confirm` asks "Enable Automated Publishing?" when the user turns content back on from Disabled.
- `ap-approval` switches between publishing automatically and manual approval.
- `ap-geo` turns "Include GEO in Content Calendar" on or off.
- `ap-reschedule` is the backend reaction: a cadence change reschedules the calendar.
- `ap-gates` shows "Set Up Google Search Console First." or "One-click Publishing Not Set Up" instead of the controls.
- `ap-draft` "Publish as Draft" menu, only for WordPress or Webflow sites.
- `ap-modal` opens the same controls as the "Publishing Settings" modal from the dashboard.

## How to get to it (user POV)

- Route `/seo/settings/autopilot?bot_id=<id>`. Page title "Set Up Automated Content". Link "Go Back" returns to the site dashboard.
- Site dashboard, Content Plan calendar: the line under the month title reads "Publishing weekly (4x/month)", "Publishing regularly (10x/month)", "Publishing daily (20x/month)", "Publishing with SEO boost (±50x/month)", or "Automated content disabled". Clicking it opens the "Publishing Settings" modal.
- Site dashboard, Content Plan calendar: the button "Change Review Settings" in the "Manual Review Required" banner opens the same modal. The banner shows only when manual approval is on or content is disabled.
- Site dashboard, Website Overview checklist: the row "Automated Content Enabled", "Continue setting up Automated Content", or "Enable Automated Content" opens the same modal when publishing is connected. Otherwise "Enable Automated Content" links to `/seo/settings/manage-site-plan`.
- Content Plan list view with the Created tab and manual approval on: the button "Change Settings" links to the page.
- Performance overview: the link "Change publish settings" links to the page, when that tip shows.
- Controls on the page: the frequency options "Disabled", "Weekly", "Regular", "Daily", "Boost" under the label "Select SEO Content Frequency:". The select labeled "Automatically Publish Content:" with the options "Publish automatically (recommended)" and "Me or my team needs to manually approve before publishing". The switch next to the heading "Include GEO in Content Calendar". The button "Customer Article Review Settings". The tile "How does this work?".

## Driving it with dev/drive

Preconditions:

- Baseline stack and base seed.
- Feature seed `seeds/autopilot-settings.py`. It creates `bots/zz-verify-autopilot` with `autoPublishEvery: 5`, `publishParams.platform: "VA"`, `publishParams.approvalRequiredAgency: false`, `websitePlatform: "other"`, `searchConsoleConnection.status: "connected"`, and `autoPilotSettings.autoCreateGeoArticles: true`.
- Keep `zz-verify-autopilot` out of `-TestBotIds`. The default list holds only `local-test-bot-001`, so the default start works. The reschedule step needs `/train_bot` to run for this bot.

Steps:

- **Open the page.** How: `/seo/settings/autopilot?bot_id=zz-verify-autopilot`. Result: heading text "Automated SEO + GEO Content", the label "Select SEO Content Frequency:", the description "Weekly:", the select "Automatically Publish Content:" on `automatic`, and the heading "Include GEO in Content Calendar".
- **Pick Daily.** How: click the text "Daily". Result: the description changes to "Daily:". Firestore: `bots/zz-verify-autopilot.autoPublishEvery` reads `1`. Backend: the bridge logs `POST /train_bot => 200`, `backend.log` has `autopublish updated zz-verify-autopilot 1 5` and `reschedule_bot ... source=autopublish_frequency_change`, then `lastRescheduledAt` holds a newer timestamp and `isRescheduling` is absent.
- **Require manual approval.** How: select "manual" in the select labeled "Automatically Publish Content:". Result: the warning "Manual review requires more effort" appears. Firestore: `publishParams.approvalRequiredAgency` reads `true`. Then select "automatic" again; it reads `false`.
- **Disable content.** How: click the text "Disabled". Result: "Disabled:" with "Requires more work and potentially lower SEO results.", the text "Enable automated content above to choose how articles are published.", and the GEO heading is gone. Firestore: `autoPublishEvery` reads `false` and `publishParams.approvalRequiredAgency` reads `true`.
- **Turn content back on.** How: click the text "Weekly". Result: the dialog "Enable Automated Publishing?" opens. Click the button "Use Automated Publishing". Firestore: `autoPublishEvery` reads `5` and `publishParams.approvalRequiredAgency` reads `false`.
- **Turn GEO articles off.** How: click the switch next to "Include GEO in Content Calendar" (the only checkbox on the page for a non-admin). Firestore: `autoPilotSettings.autoCreateGeoArticles` reads `false`.
- **Proof.** Screenshots `autopilot-weekly`, `autopilot-daily`, `autopilot-manual`, `autopilot-disabled`, `enable-confirm`, `autopilot-weekly-again`, `geo-off`. Read-backs of `autoPublishEvery`, `publishParams.approvalRequiredAgency`, `autoPilotSettings.autoCreateGeoArticles`, and a changed `lastRescheduledAt`. The bridge and backend log lines for the reschedule.

## Gotchas

- The base seed bot `local-test-bot-001` has no Search Console, so its autopilot page shows only "Set Up Google Search Console First." Use the seeded bot, or drive the "Publishing Settings" modal, which skips that gate.
- For `local-test-bot-001`, the bridge skips every `/train_bot` event except `keywordFeedback` changes. A cadence change on that bot writes the field but never reschedules.
- The cadence options are clickable `div`s, not buttons or radios. Target them by their exact text. A cadence of 5 or more shows as Weekly; the seed's base bot value `7` also shows as Weekly.
- Clicking "Boost" without a paid boost plan does not write. It routes to `/seo/settings/manage-site-plan`.
- From Disabled, any cadence click opens "Enable Automated Publishing?" and writes nothing until the user picks. Closing the dialog writes nothing. "Manually approve each article" writes `approvalRequiredAgency: true`.
- The reschedule takes a lock in `isRescheduling` that blocks other reschedules for up to 27 hours unless it clears. Rapid cadence clicks can log `reschedule_bot SKIP ... already_in_progress`. Wait for `lastRescheduledAt` to change before the next cadence click when you need each reschedule.
- The seed's two writes can reach the bridge as one event. If they do, a reschedule may already have set `lastRescheduledAt`. Compare against the value read just before the click, not against absence.
- `reschedule_bot` with no keywords makes no vendor calls. With real keywords and a GEO share configured it calls `run_geo_content_mix`. Unknown: whether that path calls a vendor.
- The approval select writes only `publishParams.approvalRequiredAgency`. The cadence paths also write `approvalRequiredAgencyChangedBy` and `approvalRequiredAgencyChangedAt`.
- "Publish as Draft" shows only for `publishParams.platform` `wordpress` or `webFlow`. The VA seed hides it. It writes `publishParams.publishManual`.
- Unknown: whether `autoPilotSettings.autoCreateGeoArticles` triggers any `/train_bot` work. No handler for it was read.
