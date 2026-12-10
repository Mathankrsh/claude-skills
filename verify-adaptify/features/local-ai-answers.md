# Local SEO AI answers by city

An agency or owner with the Google Business Profile beta and a linked profile opens Local SEO, Rankings, and sees under the keyword's map, above "Customers from Google", whether ChatGPT and Gemini mention the business in each of its cities for the selected keyword. Each city reads Mentioned, Mentioned 1 of 2, Not mentioned or Not checked per AI, with the other businesses they mentioned. A city an AI misses gets a "Write article" button, which opens the article modal on the city's stored question, "Who is the best {keyword} in {city}, {ST}?"; a city already planned from that question reads "Article planned". Accounts without the beta do not see it. The client portal shows finished checks read-only, with no Write for column, when the site's Local SEO report is on.

## Sub-features

- `done-table`: City | ChatGPT | Gemini, cell words, green dot on Mentioned, Also mentioned line (own name and error answers left out), Checked date; the newest finished check by `startedAt` wins, and a newer running re-check keeps that table with "· Checking again now" beside the date (a newer failed one reads "· The newest check did not finish").
- `write-for`: the "Write article" button (named "Write an article for {city}") opens the article modal in Prompt mode with the city's question filled in.
- `article-planned`: a `keywords` doc with `originalPrompt` equal to the city's question shows "Article planned" instead of the button.
- `running`: "Checking AI answers in {n} cities".
- `failed`: red "The AI check did not finish. It runs again with the next scan."
- `first-check-request`: a keyword with a scan and no check, or whose check failed over an hour ago, writes `bots/{id}.localAiAnswersRequest` once; `/train_bot` logs `[LOCAL_AI]` when the owner has the beta.

## How to get to it (user POV)

Sites list, a site's dashboard, then Local SEO (`/seo/maps?bot_id=<id>`), Rankings tab. Pick a keyword pill; the section sits in the Rankings card under the map and "Who ranks for", above "Customers from Google". "Write article" is at the end of a city's row.

## Driving it with dev/drive

Preconditions: Needs: no vendor, all routes. Seed `seeds/local-ai-answers.py` (the recipe runs it too): bot `zz-verify-ai-answers-bot`, "Harmony Electric" in Parker, CO with Castle Rock and Centennial service areas, keywords "electrician" (done check plus an older one), "emergency electrician" (running) and "panel upgrade" (failed), each with a scan, and one planned keyword for Centennial's question. GET `/gbp/insights` is answered by the recipe.

- **Done table.** Open `/seo/maps?bot_id=zz-verify-ai-answers-bot&tab=rankings`. "electrician" is selected. Parker reads Mentioned, Mentioned; Castle Rock reads Not mentioned, Mentioned 1 of 2, "Also mentioned: Stone Electric, AJC Electric" and "Write article (Castle Rock)"; Centennial reads Mentioned 1 of 2, Not checked and "Article planned" (its check has no stored question, so the page rebuilds it); the footer reads "Checked {Mon D}" of the newest check.
- **Write article.** Click "Write article" on Castle Rock: the "Add New Article" modal opens in Prompt mode with "Who is the best electrician in Castle Rock?" in its input. Escape closes it; never press Create.
- **Running and failed.** Click the "emergency electrician" pill: "Checking AI answers in 3 cities". Click "panel upgrade": the red failed line.
- **Request after a failed check.** The recipe sets `dontTrigger: false` on the bot before it opens "panel upgrade". The seeded failed check started a day ago, so the page writes `localAiAnswersRequest: {keywords: ["panel upgrade"], requestedAt}` once. The bridge forwards it to `/train_bot`, which runs the check: with vendors blocked, all 12 DataForSEO answers (3 cities, 2 AIs, 2 each) are refused, and the check saves as failed. The recipe sets `dontTrigger: true` again.
- **Layout.** Section screenshots at 1440, 1280 and 375 px, plus hover and keyboard focus on Castle Rock's "Write article" button; header columns line up with cells; no horizontal scroll at 375.
- **Proof.** `manifest.json` with every check, `section-*.png` crops of the section, `request.json` with the written request, and the bridge and backend lines from `just local-logs triggers` and `just local-logs egress`.

## Gotchas

- The Firestore emulator here runs without `firestore.rules`, so the new `localAiAnswers` read rule is not exercised locally.
- Without the beta, `/seo/maps` shows the no-access page, so the section's own beta gate cannot be seen apart from the page's.
- The bot must have `dontTrigger: false` for the request to reach the `[LOCAL_AI]` block: `/train_bot` returns before it on a `dontTrigger` bot. Turning it off also runs the rest of `/train_bot` once for this bot, with vendors blocked.
- Unknown: how a running check that turns done while the page is open reads; the seed only has static states.
