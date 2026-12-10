# Proposal competitor chart AI mentions

The "AI Mentions vs. Organic Traffic" chart in a proposal shows how often AI answers named the client and each competitor, as "X of N", read live from the bot's latest AI visibility report. Prospects see it on the public proposal page and agencies see it in the proposal builder. With no report it says the measurement is running or not available yet.

## Sub-features

- `measured`: client shows report totalMentions of N, matched competitors show their report count, others show a dash.
- `measuring`: no report while visibility analysis runs; a "Measuring AI mentions…" note.
- `unavailable`: no report and no run; an "AI mention data not available yet." note.

## How to get to it (user POV)

- Public proposal link: `/seo-proposal?bot_id=<botId>`, the Competitive Analysis section.
- Proposal builder: Pitch Mode, open the proposal, Competitive Analysis row.

## Driving it with dev/drive

Preconditions: Needs: no vendor, all routes. Base seed plus `seeds/proposal-competitor-mentions.py` (three bots, one per state, each with a published Competitive Analysis row).

- **Measured.** Open `/seo-proposal?bot_id=zz-proposal-measured`. The chart shows "42 of 44", "24 of 44", "11 of 44", and a dash for Fort Atkinson Roofing Co.
- **Measuring.** Open `zz-proposal-measuring`. The note "Measuring AI mentions…" shows and no counts.
- **Unavailable.** Open `zz-proposal-unavailable`. The note "AI mention data not available yet." shows and rows show a dash.
- **Proof.** One screenshot and ARIA snapshot per state, and traffic values unchanged.

## Gotchas

- The public page waits on `companyInfo`; a bot without it stays on "Loading proposal content...".
- The chart prefers the report named by `visibilityAnalysis.lastReportId`, then the newest by `createdAt`.
