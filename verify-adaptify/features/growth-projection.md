# Growth projection card

A pilot agency that creates a new site sees a growth card at the top of the site's dashboard while agent-led setup runs. It shows the site's own estimated search traffic for the past 12 months and a dotted projection to +75% over the next 12, with "Continue setup" as the main action. Gates: the viewer is an onboarding pilot (verified email on the pilot list), created the site, the site has no published articles, and setup is not complete. Everyone else keeps the setup hero.

## Sub-features

- gp-loading: "Researching your site's search traffic…" with a skeleton, from site creation until the result lands, at most 15 minutes.
- gp-ready: headline "Adaptify can grow {Company}'s search traffic by 75% in 12 months", info tooltip, solid past line, "Today" marker, dotted projection, legend buttons "Estimated visitors per month" and "Ranking keywords".
- gp-projection-only: no usable history or a DataForSEO error. Headline without the company, dotted indexed line only, static "Projected visitors" legend, no "Today".
- gp-continue: "Continue setup" opens the setup chat in the sidebar.

## How to get to it (user POV)

- Create a site as a pilot user, then open its dashboard, `/seo/dashboard?bot_id=<id>`. The card replaces the setup hero in the overview, under "Site Plan" and "Website Settings".
- The card's entry point is the site's first `sourceUrl`. The recipe writes it to the bot doc, as site creation does.

## Driving it with dev/drive

Preconditions: Needs: `dataforseo` for gp-ready (one call, $0.1356 on 2026-11-16); no vendor for gp-projection-only. All routes. Seed `seeds/growth-projection.py`: Auth emulator user mathanbuilds@gmail.com (emailVerified) and `bots/demo_site` "Lowry Dental" created by it, createdAt now, `dontTrigger: true`, no `sourceUrl`, no `growthProjection`. Sign in with `DRIVE_EMAIL=mathanbuilds@gmail.com DRIVE_PASSWORD=pilot-local-123`, and set `GP_EXPECT=ready` or `GP_EXPECT=projection_only`. Drive within 15 minutes of the seed, or the loading state times out to the hero.

- **Loading.** Open the dashboard. The card shows "Researching your site's search traffic…", and no "Finding a site like yours".
- **Trigger.** The recipe writes `{dontTrigger: false, sourceUrl: "https://lowrydental.com"}` with `dev\drive\fs.py set`, then polls `growthProjection.status` every 0.5 s. Backend log: `[GROWTH_PROJECTION] claimed`, then `dataforseo ...` or `dataforseo_error ...`, then `result ... status=<status>`.
- **Card.** The card swaps in on its own. The recipe checks the headline, tooltip text, line count, the dotted line and the "Today" marker.
- **Legend.** Ready only. Each legend button sets `aria-pressed="false"` and removes its lines: visitors takes the past and projected lines, keywords takes its line.
- **Continue setup.** Click it. The setup chat prompt `#product-sidebar-prompt` is visible.
- **Proof.** Screenshots 01-loading, 02-ready or 02-projection-only, 03-legend-off, and the readback of `growthProjection` with status, reason, months, projection, growthPct 75, computedAt and requestId. Elapsed time from the write to the result. `just local-logs egress` shows one `api.dataforseo.com` line.

## Gotchas

- The `sourceUrl` write also runs the new-site pipeline. Its DNS check is blocked by the egress gate, so it soft-deletes the site (`delete`, `addSiteErrorMsg: Website domain does not resolve in DNS`). The card still writes, but the setup chat then says "Setup is not available for this website." That is a local artifact, not the card.
- The seed sets `preventAutoClusterGeneration: true` so the new-site pipeline cannot spend DataForSEO calls on clusters when `dataforseo` is allowed.
- The setup chat opens on its own on a site in setup, and its header has no close button, so the Continue setup check only proves the chat is open after the click, not that the click opened it.
- The seed is idempotent but `createdAt` is set at seed time. Reseed before a late rerun.
