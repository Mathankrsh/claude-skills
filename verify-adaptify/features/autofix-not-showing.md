# Auto-Fix not showing

A customer with Auto-Fix on opens the Technical SEO page and sees the truth about live fixes. A live fix that our last check did not find on the site carries "Not showing yet", and the banner and group counts include it. Fixes we took off the site say why, for example when the page moved or is gone. Gates: the user has `siteAutofixBeta`, the site has a finished audit, and the Auto-Fix script is installed.

## Sub-features

- `ans-banner`: the banner reads "2 fixes active · 1 not showing yet" and "2 fixes retired".
- `ans-group`: the collapsed live group reads "2 fixes live · 1 not showing yet".
- `ans-tag`: exactly one live fix row carries "Not showing yet".
- `ans-retired`: the retired list intro reads "Fixes we took off your site. Each one says why." and shows the moved and gone page reasons.

## How to get to it (user POV)

- Open `/seo/technical?bot_id=<id>`. The "Technical SEO Fixes" card holds the banner.
- Choose "Manage fixes" to open the review window on "Live on your site".
- In the review window, choose "Retired fixes".

## Driving it with dev/drive

Preconditions: Needs: no vendor. The base seed is loaded. The recipe runs `seeds/autofix-not-showing.py` itself. The seed turns on `siteAutofixBeta` for `test@adaptify.dev` and gives `local-test-bot-001` a finished audit, an installed script, and four pages. The homepage has two live fixes. Its meta description has `lastCheckFailedAt` newer than `lastVerifiedAt`. One page has a `page_moved` retired fix, and one has a `page_gone` retired fix. Drive with `just drive autofix-not-showing temp\<ticket>\verify\autofix-not-showing`.

- **Seed check.** No user action. The recipe reads `bots/local-test-bot-001` and expects `siteFixes.snippetInstalled` to be `true`.
- **Banner.** Open `/seo/technical?bot_id=local-test-bot-001`. "Technical SEO Fixes" loads within 90 s. The banner reads "2 fixes active · 1 not showing yet" and has a "2 fixes retired" button.
- **Live group.** Choose "Manage fixes". "Live on your site" shows. The "Titles and metadata" group button reads "2 fixes live · 1 not showing yet".
- **Tag.** Open the group. Exactly one row shows "Not showing yet".
- **Retired reasons.** Choose "Retired fixes", then open "Titles and metadata … 2 fixes retired". The intro reads "Fixes we took off your site. Each one says why." The rows show "This page now redirects to another page, so the fix no longer applies." and "This page no longer exists on your site."
- **Proof.** Screenshots `banner-not-showing`, `modal-group-not-showing`, `modal-not-showing-tag`, and `modal-retired-reasons`, plus the seed line `[seed] bots/local-test-bot-001: 2 live fixes (1 not showing), 2 retired (page_moved, page_gone)`.

## Gotchas

- The bridge skips `/train_bot` for `local-test-bot-001`, so nothing crawls, compiles, or verifies. The "not showing" state comes only from the seeded fields. The backend that writes `lastCheckFailedAt` is not driven here.
- The seed deletes and rewrites every `sitePages` doc on `local-test-bot-001`. Reseed before any other feature that needs that bot's pages.
- On this machine the Firestore emulator needs the sandbox off, because Java opens local sockets.
- When port 3000 is taken, run the frontend on `LOCAL_FRONTEND_PORT=3010` and pass the same variable to `just drive`.
