---
name: ux-first
description: Build Adaptify UI right the first time. The build-side twin of adaptify-ux-review, with the same judgment moved into framing, design and build, so the review finds nothing to redo. Use inside /implement for any change a customer sees, such as a screen, card, modal, copy, chat reply, email, status or number.
---

# UX first

`adaptify-ux-review` judges finished work. This skill applies the same judgment while you build. It runs inside `/implement`: each section below names the `/implement` step it belongs to. It adds no new gate. Skip it for backend-only or admin-only work that no customer sees.

Dom's sources stay the authority. Paths are from the Work root:

- `AI-skills-and-setup/skills/adaptify-product-principles/SKILL.md`: P1 to P31 and the six-question self-check. Keep it in context the whole time.
- `AI-skills-and-setup/skills/adaptify-ux-review/references/`: `decision-tests.md`, `ui-conventions.md` (Hans's craft rules), `customer-language.md`, `trade-offs.md`, `product-map.md` (glossary), and `catalogue/` with its `catalogue-index.md`.

When this skill and those files disagree, those files win. Read them from the clone, not through the symlink. A bare principle code here, such as P6, means the product principles file. The review skill's own `principles.md` uses a different P01 to P24 list.

## At Frame (`/implement` step 1)

Write these four lines into the frame paragraph before any research:

1. **User.** Agency owner or account manager, end client in the white-label portal, prospect, or internal admin.
2. **Job and underlying problem**, in the customers' words, not the requested feature. Name the row in `decision-tests.md` that applies, and its consequential failure. You will build against that failure.
3. **Journey moment.** First use, daily delivery, or occasional. A first-use problem outranks later friction.
4. **Surface.** Pick the catalogue file or files for this screen.

Then find what was already decided. Search Notion with the plugin tools for the feature's agency words, team words and UI labels. A decision Hans or Dom recorded is binding. Overrule it only with evidence it did not have, and tell Mathan. Count distinct agencies that raised the problem, not mentions. Skip Fathom.

## At Design (`/implement` step 3)

Make the product call before you build it. Apply Hans's rules in this order. The full text and precedents are in the review skill's Step 6.

1. Default no to a new list, inbox, tab, page, setting or mode. Fold the job into an existing view or the agent.
2. Solve the underlying problem, not the requested feature.
3. Decide for the customer, editable later. Automation is on by default.
4. Do not make a simple step complex for an edge case.
5. Activation and delivery come first. Secondary features wait or go opt-in.
6. Generalize a one-customer request, or decline it with a workaround.
7. Never hide a quality problem behind a toggle. Fix the default.
8. Wow or nothing. Remove an underwhelming feature instead of polishing it.
9. Ship unproven coverage as a small, reversible slice.
10. Client-facing defaults protect the agency's credibility.

Then decide how it looks:

- **Precedents.** Run `python3 AI-skills-and-setup/skills/adaptify-ux-review/scripts/catalogue_tool.py search <words>`. Read the Reviewer cheat-sheet at the top of the surface file, and also check `cross-cutting.md`. If the end client sees it, check `white-label-and-client-portal.md` too. Name the closest bad entry to avoid and the closest good entry to copy.
- **A simpler presentation.** Compare at least one simpler form that meets the same acceptance line on the populated screen. Examples are one column heading against a label on every row, or a quiet number against a pill. When two precedents pull apart, `trade-offs.md` says what decides it.
- **The neighbor.** Find the screen that already shows the same thing, and match it.

Put the four frame lines, the call, the precedent IDs and the chosen presentation in `plan.md` under Design.

## At Build (`/implement` step 6)

Build to these rules. Each one is a finding the review would otherwise raise.

**Craft.** Hans's rules are verbatim in `ui-conventions.md`. Read them once per task.

- Use the canonical primitives that exist: `BaseModal`, `CloseButton`, `ConfirmationModal`, `BetaBadge`, `CopyLinkButton`. Copy the nearest form, footer and button classes in the same flow, and follow `PROJECT_GUIDELINES.md`. Do not invent a shared component. When you find two copies of one element that have drifted apart, such as three "Copy" buttons, bring them to one.
- No `text-xs`. No yellow or amber in customer UI. Use no new colors and as few tags and pills as you can. Icons come from lucide.
- Primary accents and on-states, such as a switch that is on, use `brand-purple`. Hans calls indigo and blue off-brand.
- Button copy is the user's next action. Primary action first. One name per concept. Labels never sound scarier than the action.
- A modal has a body and footer buttons. Never bury an action button in body text.
- Spacing shows structure. Do not add a helper subtitle to explain a confusing control. Make the control clear.
- Say each thing once per screen. A heading needs no tooltip that repeats it, a state word shows in one place, and a BETA badge needs no beta box under it. When the word must stay for screen readers, put it in an `sr-only` span.
- A status and an action are separate controls. The status is a pill or plain text. A link that leaves the app is its own control with lucide `ExternalLink` or `ArrowUpRight`, opens a new tab, and has an `aria-label` that names where it goes.
- A pointer to help is a link. "Contact support" opens Get Help with the site and a way back.
- Share on a touch device opens the phone's share sheet. On a computer it opens a modal with the link and `CopyLinkButton`.

**States.** Build every state the job hits, not only the happy path.

- Loading uses a skeleton shaped like the final layout. Long work shows real progress, such as "25 of 50". Never show an empty message while data is loading.
- Empty means show nothing (product principle P6), or lead to the success path when the job needs one.
- An error says what happened and what to do next. A failure is red.
- Anything slow or async shows saved, applied, stale or failed, and what happens next.

**Truth.**

- Trace every new number, label and status to where the backend writes it. A stored 0 that means "unknown" must never look like a real 0. Keep a real 0 real.
- Labels and buttons do exactly what they say. Scope is explicit: account, site or article, and existing or queued items.
- The same value shows the same everywhere. A user change sticks after a refresh and reaches the next person.
- Destructive, billing, publishing or client-visible actions state the consequence and get a confirmation or an undo. Routine steps get no confirmation.
- If the change adds, alters or removes a capability, the Adaptify agent must be able to do it too (product principle P29), or the plan lists the gap.
- Nothing that reaches the end client carries the Adaptify name.

**Layout.**

- Build with the longest credible content and the real number of rows.
- Anything that appears on hover or focus moves nothing else: not the value, not the row height, not the next row.
- Switching between items of one kind, such as keywords, tabs or filters, keeps the container's size. A short list leaves space under it, and a long one scrolls inside it.
- Long names end in an ellipsis and never push a panel off screen. In a grid or flex row, that needs `minmax(0,1fr)` or `min-w-0` on the column.
- It works at 375 px, at a 1280 px laptop and at a wide desktop width. Header buttons stay on one row at 1280 px.

**Words.** Use the agency's words from `customer-language.md` and the product's terms from `product-map.md`. Never use internal words such as bot, chain, train or ids. Placeholders and examples come from the customer's own data, such as their Google categories or their keyword topics, with a neutral fallback such as "a service you offer".

## Before Review (`/implement` step 6, after the last green slice)

1. Render the populated screen on the local stack with `/verify-adaptify`. Capture 1440 px, 1280 px and 375 px, at rest, on hover and on keyboard focus. Capture every state you built.
2. Walk each screen as a dentist who has never seen Adaptify, with the six questions in `adaptify-product-principles`. Fix every "no" by principle before review, not nit by nit.
3. Check the decision test's consequential failure on the real build. Also reopen, refresh, and follow the work to the next person. Open every shared link signed out.
4. Write in `plan.md` what you checked, the states and viewports covered, and what was not checked.

For a large or risky visible change, such as a new flow, a new surface, an all-customer rollout or a disputed call, also run `adaptify-ux-review` as the UX gate after `/hard-review`. Expect few findings, because this skill already covered its checks.
