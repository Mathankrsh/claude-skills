---
name: product-walkthrough
description: Create a private, screenshot-led Notion walkthrough from a verified real product journey so stakeholders can review an implemented change and share an accurate internal guide. Use for feature walkthroughs tied to a branch, PR, MR, or ticket. Do not use for mockups, reconstructed UI, public launch documentation, or generic prose-only documentation.
---

# Product walkthrough

Create a concise visual narrative of the product as it actually behaves. The document should let a stakeholder review the feature without checking out the branch, while remaining useful as an internal handoff.

## Establish the evidence

Read the source ticket and implementation diff before writing. Treat ticket claims and old screenshots as context, not proof of the current UI.

Turn every material UI request in the source ticket into a capture inventory before opening the product. For each item, record the real route, required UI state, and the screenshot that will prove it.

Identify the real user story, entry point, states, variants, labels, and important non-goals.

Verify the current branch or MR and record the exact review link, branch, and latest commit.

Use screenshots of the actual implemented UI. Do not present mockups or stale production screens as the implemented result.

## Non-fabrication gate

Every screenshot must come from the actual product code reached through a real user-accessible route. Data may be synthetic or belong to an authorized internal test entity, but the interface, composition, navigation, and state transitions must be produced by the product itself.

Never:

- Hand-build, restyle, or reconstruct HTML/React to resemble the product.
- Place real components inside an invented page, modal, dashboard, or wrapper.
- Use a static screenshot as a background or composite several captures into a purported product screen.
- Treat Storybook, a component fixture, a review-only route, or isolated components as evidence of the end-to-end product journey.
- Describe a reconstruction as acceptable because it is labelled synthetic, internal, representative, or fixture-only.

If the real route cannot be rendered safely, stop. Report the capture blocker and the exact access, test entity, seed data, emulator, or preview deployment needed. Do not create a product walkthrough from substitute UI.

## Choose a safe capture surface

Prefer, in order:

- The implemented branch running locally through the actual product route, using repository-supported seed data, emulators, or test configuration only for data and services.
- A preview deployment for that exact branch.
- An existing company-owned internal test account or test entity when the feature cannot be represented locally.

Never use a customer account, customer site, or customer data for convenience. Do not impersonate a customer or mutate production merely to obtain screenshots. Impersonation of a company-owned internal test account is allowed only when the user authorizes it and the account is clearly internal. If a capture step would create, edit, publish, connect, bill, message, or delete live data, stop at the last non-mutating screen unless the user has explicitly authorized that exact internal test mutation.

Use the Browser skill for visual interaction and screenshots. Use purpose-built connectors for semantic Notion operations. Never inspect cookies, local storage, passwords, or secret values.

## Capture the walkthrough

Show the path a real user follows from the real entry point. Do not capture isolated components or recreate missing context.

Capture the minimum sequence that explains the outcome: entry point, key action, important variants or validation, and success state.

Capture every material item in the source-ticket inventory. A code reference or prose claim is not a substitute for a screenshot of a requested UI state.

Crop to the relevant application surface while retaining enough navigation context to orient the reader.

Remove or obscure secrets, connection codes, personal data, and unrelated customer identifiers. Prefer synthetic data rendered by the actual product route or an internal Adaptify test entity over redaction.

Use descriptive filenames in sequence, such as `00-entry-point.png`, `01-open-guide.png`, and `02-success-state.png`.

Upload images as native private Notion attachments. Never make product screenshots depend on Catbox, anonymous upload sites, or other temporary public hosts.

When local binary uploads require the ntn CLI, verify the resulting page blocks through the Notion API. Do not assume a `file-upload://` Markdown URL was resolved: each image block must have `image.type: file` and a non-empty Notion file URL. If the Markdown converter creates an empty external image block, patch that block with `image.file_upload.id` and its caption.

## Create the Notion page

Read `references/walkthrough-template.md` before composing the page.

Create a new page. Do not repurpose or edit a reference walkthrough.

Prefer a child page under the internal source ticket when that matches the workspace pattern and the ticket is private. Otherwise use the private parent the user names.

Inherit the parent's private/internal access. Do not enable public sharing, publish to the web, or broaden workspace access.

Lead with the MR/PR and a one-sentence outcome callout. Follow with the real story and screenshot sequence, then caveats and review links.

Keep the stakeholder page focused on the requested outcomes and their screenshots. Omit engineering checklists, verification matrices, rollback plans, and similar delivery ceremony unless the user explicitly asks for them or they are essential to understanding a material risk.

Explain what each screenshot proves. Avoid narrating every visible control.

Clearly distinguish implemented behavior, production behavior, test data, and anything not yet verified. Fixture-only or reconstructed UI is not admissible evidence.

## Verify before handoff

Re-fetch the completed Notion page and confirm the title, links, section order, captions, and every image.

Confirm the page is under the intended private/internal parent and no public sharing was enabled.

For a page that must be private, verify `public_url` is null. Do not place it under a parent with a public URL. Create it at the private workspace level or under another verified-private parent.

Cross-check labels and states against the current code or rendered UI.

Reconcile the finished page against the source-ticket capture inventory. Do not hand off a walkthrough while any material requested UI state is only described as implemented, pending capture, or proven solely by code. Either capture it or clearly report that the walkthrough remains incomplete and name the blocker.

Record the provenance of every screenshot: exact route, branch or deployment, commit, and test entity or seed mechanism. Confirm that no screenshot came from a review-only route, invented wrapper, or reconstructed interface.

If verification reveals fabricated or reconstructed UI, do not hand off the page. Mark the artifact invalid or remove it as authorized, disclose the mistake, and restart only from a real product surface.

Report the Notion URL, branch/MR, capture surface, test data used, and any evidence gaps. State explicitly that no customer data was touched.
