# Article review and approval

A written article can need two approvals before it publishes. The agency user approves it inside the app on the article page. The agency's client then reviews it on the white-label review page and clicks Approve, or clicks Decline and gives a reason and a comment. Each decision shows on the page at once and lands on the article's keyword record, which the calendar, dashboard filters and autopublish read. Approval also locks the article's scheduled date. The gates are per site: `publishParams.approvalRequiredAgency` ("Me or my team needs to manually approve before publishing") and `publishParams.approvalRequiredWhitelabel` (client approval in "Customer Article Review Settings"). With client approval off, the review page shows only "Comment" and "Give Feedback". With agency approval on, the client page hides review until the agency approves.

## Sub-features

- `ar-gate` the client page shows "This article is pending agency approval and isn’t available for review yet." until the agency approves.
- `ar-agency` the agency approves on the article page; the date gets pinned by approval.
- `ar-client-approve` the client clicks Approve on the review page.
- `ar-client-decline` the client clicks Decline and submits a reason and comment.
- `ar-feedback` with client approval off, the client gets "Give Feedback" instead of Approve and Decline.
- `ar-comments` the client comments on single blocks with "Comment" and "Save comments".
- `ar-dashboard` the dashboard list view counts articles in "Pending" and shows declined ones.

## How to get to it (user POV)

- Agency, article page: `/seo/article?keyword=<text>&bot_id=<id>&keyword_id=<id>`, opened from any calendar card or list row on the site dashboard. In the Overview panel, the orange card "This article requires your approval before automatically publishing." has the button "Approve". After approval with client approval still needed, the blue card reads "Approved by agency. Now awaiting client approval before publishing." with the link "View in Portal" and the button "Remove approval". With only client approval on, the blue card reads "This article requires client approval for auto-publishing.".
- Client, review page: `/review-article?bot_id=<id>&keyword=<text>&keyword_id=<id>`. "View in Portal" opens this page on `seostats.io` or the agency's custom domain; locally use the localhost route. The top bar has "Go Back", the text "Status: Article is ready for approval", and the buttons "Comment", "Decline" and "Approve". After a decision the status reads "Article Approved", "Article Declined", "Article Feedback Resolved" or "Article Updated on <date>".
- Decline dialog: heading "Give Feedback", select "Feedback Reason *" with "Inaccuracies in content", "I don't like the tone of voice", "I don't like the content", "Other", the text area "Add Comment to help improve the article" (placeholder "Start typing here..."), and the button "Save and Decline".
- Client portal list: the client portal's content view links each article to the review page. Unknown: the exact portal route and link text; it was not traced.
- Agency dashboard: `/seo/dashboard?bot_id=<id>&contentView=list`, buttons "Scheduled (n)", "Pending (n)", "Published (n)" and "Overdue (n)". The legacy query `filter=review` opens "Pending".
- Settings: `/seo/settings/autopilot?bot_id=<id>`, select "Automatically Publish Content:" for the agency gate, and the button "Customer Article Review Settings" for the client gate.

## Driving it with dev/drive

Preconditions:

- Baseline stack and base seed. Vendor mode `none` works.
- Feature seed `seeds/article-review-approval.py`. It creates `bots/zz-verify-ar-bot` with `publishParams.approvalRequiredAgency: true`, `publishParams.approvalRequiredWhitelabel: true`, `companyName` set, and `dontTrigger: true`. It writes two articles with no LLM run. Each article is a keyword doc with `status: "written"`, `title`, `articleId`, `articleDone` and a future `plannedDate`, plus `bots/zz-verify-ar-bot/conversations/<articleId>` with `langchain_type: "writeArticleChain"`, `keyword`, `keywordId`, `keywordDocId`, `status: "done"`, `messages.0.text` (markdown) with `messages.0.datetime`, and `acknowledged` and `finished` set. `zz-verify-ar-kw-1` has no approvals. `zz-verify-ar-kw-2` has `agencyApprovalStatus: "Approved"`, `pinnedDate: true`, `pinnedByApproval: true`.
- No `-TestBotIds` change is needed. The bot and keywords carry `dontTrigger`, so `/train_bot` and `/enrich-keyword` return early. The conversations must not carry `dontTrigger`, because `/ask_bot` copies the client decision onto the keyword.

Steps:

- **Client sees the agency gate.** How: `/review-article?bot_id=zz-verify-ar-bot&keyword=roof%20repair%20cost%20guide&keyword_id=zz-verify-ar-kw-1`. Result: the text "This article is pending agency approval and isn’t available for review yet." and no "Approve" button.
- **Agency approves.** How: `/seo/article?bot_id=zz-verify-ar-bot&keyword=roof%20repair%20cost%20guide&keyword_id=zz-verify-ar-kw-1`, then the button "Approve" inside the card "This article requires your approval before automatically publishing.". Result: the card changes to "Approved by agency. Now awaiting client approval before publishing.". Firestore on `keywords/zz-verify-ar-kw-1`: `agencyApprovalStatus: "Approved"`, `agencyApprovalTimestamp` set, `agencyApprovalAudit.userId` set, `pinnedDate: true`, `pinnedByApproval: true`, `plannedDate` unchanged. The bridge logs `POST /enrich-keyword`; the backend logs `[AGENCY_APPROVAL_AUDIT] saved receipt=` and `python dev/drive/fs.py list bots/zz-verify-ar-bot/private/agencyApprovalAudit/events` shows one receipt.
- **Client approves.** How: reopen the review URL for `zz-verify-ar-kw-1`, then the button "Approve". Result: "Status: Article Approved", and the "Approve" and "Decline" buttons disappear. Firestore on `conversations/zz-verify-ar-article-1`: `customerApproval.status: "Approved"`, `customerApproval.approvalStatusChangedFromReview` set, `keywordId: "zz-verify-ar-kw-1"`. Then the bridge logs `POST /ask_bot` and the keyword gets `customerApprovalStatus: "Approved"` and `customerApprovalTimestamp`, and stays `pinnedDate: true`.
- **Client declines.** How: `/review-article?bot_id=zz-verify-ar-bot&keyword=gutter%20cleaning%20checklist&keyword_id=zz-verify-ar-kw-2`, the button "Decline", select "Inaccuracies in content" in "Feedback Reason *", type a comment in "Start typing here...", then "Save and Decline". Result: "Status: Article Declined". Firestore on `conversations/zz-verify-ar-article-2`: `customerApproval.status: "Declined"`, `customerApproval.reason: "inaccurate content"`, `customerApproval.comment` equal to the typed text, `customerApproval.approvalStatusChanged` set. Then the keyword gets `customerApprovalStatus: "Declined"` and keeps `pinnedDate: true` and `pinnedByApproval: true`, because the agency approval still holds.
- **Proof.** Screenshots `review-pending-agency`, `agency-approval-required`, `agency-approved`, `review-ready`, `review-approved`, `decline-form`, `review-declined`. Read-backs of `agencyApprovalStatus`, `pinnedDate`, `pinnedByApproval` on kw-1; `customerApproval.status` on both conversations with `reason` and `comment` on article 2; `customerApprovalStatus` on both keywords. The bridge lines `POST /ask_bot => 200` after each client click.

## Gotchas

- The client decision is stored on the conversation doc first. The keyword's `customerApprovalStatus` appears only after `/ask_bot` runs. Read the conversation for the click and the keyword for the trigger; a keyword read too early shows no status.
- A conversation with `dontTrigger: true` blocks that copy. A conversation with `langchain_type` and `messages` but no `acknowledged` starts the article-writing chain on create, which calls the LLM. Keep `acknowledged` and `finished` in any seed.
- `/ask_bot` sends an approval or decline email to the agency after it updates the keyword. With vendors `none` the send fails. Unknown: whether that failure surfaces as a non-200 on the bridge or only in the backend log. The keyword fields are written before the send.
- The `/ask_bot` email path reads `bot.companyName`, `bot.sourceUrl` and the owner's `users/{uid}.email`. A seed without `companyName` makes the handler fail after the keyword update.
- The article page renders the Overview card in a side pane and in a modal pane, so the same banner text can exist twice. Match the visible one.
- With `approvalRequiredWhitelabel` off, the review page shows "Give Feedback" and "Comment" only; "Give Feedback" writes `customerApproval.reason` and `comment` without a status.
- Approve and Decline disable when `customerApproval.status` is set to anything except `ArticleUpdated`, and they hide for `Approved`, `Declined` and `Resolved`. Reseed to rerun.
- The labels "Approve" and "Decline" on the review page are hidden below the `md` breakpoint (768 px), so the buttons have no accessible name on a phone viewport. Drive at desktop width.
- Rerunning the seed resets the conversations, which fires `/ask_bot` and writes `customerApprovalStatus: ""` onto the keywords. The seed waits 6 seconds and then rewrites the keywords. Run it with the bridge up so that order holds.
- The local test user has `role: "admin"`, so admin-only blocks may also show on `/seo/article`. Scope the "Approve" click to the approval card.
- The production links "View in Portal" point at `seostats.io` or a custom domain, not localhost. Drive the review page by its local route.
- Unknown: whether `article_policy_reconciliation_mode` is on in the local backend env. If it is, the seeded conversation's `finished` field makes `/ask_bot` run the article-completion capture on create.
