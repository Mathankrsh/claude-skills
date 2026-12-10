// article-review-approval: agency approval on /seo/article, then client
// approval and client decline on /review-article, with the Firestore fields
// each action writes. Needs seeds/article-review-approval.py.

const BOT = "zz-verify-ar-bot";
const A1 = { kw: "zz-verify-ar-kw-1", article: "zz-verify-ar-article-1", keyword: "roof repair cost guide" };
const A2 = { kw: "zz-verify-ar-kw-2", article: "zz-verify-ar-article-2", keyword: "gutter cleaning checklist" };
const KW = (a) => `bots/${BOT}/keywords/${a.kw}`;
const CONV = (a) => `bots/${BOT}/conversations/${a.article}`;
const q = (a) => `bot_id=${BOT}&keyword=${encodeURIComponent(a.keyword)}&keyword_id=${a.kw}`;

const AGENCY_BANNER = "This article requires your approval before automatically publishing.";
const AGENCY_DONE = "Approved by agency. Now awaiting client approval before publishing.";
const PENDING_AGENCY = "This article is pending agency approval";
const DECLINE_COMMENT = "Please add local pricing examples.";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

async function waitDoc(s, path, ok, timeoutMs = 30000) {
  const end = Date.now() + timeoutMs;
  let doc = null;
  while (Date.now() < end) {
    doc = await s.firestore(path);
    if (doc && ok(doc)) return doc;
    await sleep(750);
  }
  return doc;
}

const status = (d) => (d && d.customerApproval ? d.customerApproval.status : undefined);

async function run(s) {
  const page = s.page;

  s.step("precondition: article 1 has no approvals, article 2 is agency approved");
  const kw1 = await s.firestore(KW(A1));
  const conv1 = await s.firestore(CONV(A1));
  const kw2 = await s.firestore(KW(A2));
  const conv2 = await s.firestore(CONV(A2));
  s.expect(kw1 && kw1.status === "written" && !kw1.agencyApprovalStatus && !kw1.customerApprovalStatus && !kw1.pinnedDate, "seed: kw-1 written, no approvals, not pinned");
  s.expect(conv1 && conv1.langchain_type === "writeArticleChain" && !conv1.customerApproval, "seed: article-1 finished, no customerApproval");
  s.expect(kw2 && kw2.agencyApprovalStatus === "Approved" && kw2.pinnedDate === true && !kw2.customerApprovalStatus, "seed: kw-2 agency approved, pinned, no client decision");
  s.expect(conv2 && !conv2.customerApproval, "seed: article-2 has no customerApproval");

  s.step("ar-gate: the client page hides review until the agency approves");
  await s.goto(`/review-article?${q(A1)}`);
  s.expect(await visible(page.getByText(PENDING_AGENCY)), `'${PENDING_AGENCY}...' is visible on /review-article for kw-1`);
  s.expect((await page.getByRole("button", { name: "Approve", exact: true }).count()) === 0, "no 'Approve' button while agency approval is pending");
  await s.shot("review-pending-agency");

  s.step("ar-agency: approve on /seo/article");
  await s.goto(`/seo/article?${q(A1)}`);
  const banner = page.getByText(AGENCY_BANNER, { exact: true }).locator("visible=true").first();
  s.expect(await visible(banner), `agency banner '${AGENCY_BANNER}' is visible`);
  await s.shot("agency-approval-required");
  await banner.locator("xpath=..").getByRole("button", { name: "Approve", exact: true }).click();
  s.expect(await visible(page.getByText(AGENCY_DONE, { exact: false }).locator("visible=true")), `'${AGENCY_DONE}' is visible`);
  const kw1a = await waitDoc(s, KW(A1), (d) => d.agencyApprovalStatus === "Approved");
  s.expect(kw1a && kw1a.agencyApprovalStatus === "Approved", `kw-1 agencyApprovalStatus == "Approved" (got ${kw1a && kw1a.agencyApprovalStatus})`);
  s.expect(kw1a && !!kw1a.agencyApprovalTimestamp, "kw-1 agencyApprovalTimestamp is set");
  s.expect(kw1a && kw1a.pinnedDate === true && kw1a.pinnedByApproval === true, "kw-1 pinnedDate true and pinnedByApproval true");
  s.expect(kw1a && kw1a.plannedDate === kw1.plannedDate, `kw-1 plannedDate unchanged ${kw1.plannedDate} (got ${kw1a && kw1a.plannedDate})`);
  await s.shot("agency-approved");

  s.step("ar-client-approve: client approves on /review-article");
  await s.goto(`/review-article?${q(A1)}`);
  s.expect(await visible(page.getByText("Article is ready for approval", { exact: true })), "status 'Article is ready for approval' is visible");
  const approve = page.getByRole("button", { name: "Approve", exact: true });
  s.expect(await visible(approve), "button 'Approve' is visible");
  s.expect(await visible(page.getByRole("button", { name: "Decline", exact: true })), "button 'Decline' is visible");
  await s.shot("review-ready");
  await approve.click();
  s.expect(await visible(page.getByText("Article Approved", { exact: true })), "status 'Article Approved' is visible");
  s.expect((await page.getByRole("button", { name: "Approve", exact: true }).count()) === 0, "'Approve' button is gone after approval");
  await s.shot("review-approved");
  const conv1b = await waitDoc(s, CONV(A1), (d) => status(d) === "Approved");
  s.expect(status(conv1b) === "Approved", `article-1 customerApproval.status == "Approved" (got ${status(conv1b)})`);
  s.expect(conv1b && conv1b.customerApproval && !!conv1b.customerApproval.approvalStatusChangedFromReview, "article-1 customerApproval.approvalStatusChangedFromReview is set");
  const kw1b = await waitDoc(s, KW(A1), (d) => d.customerApprovalStatus === "Approved", 45000);
  s.expect(kw1b && kw1b.customerApprovalStatus === "Approved", `kw-1 customerApprovalStatus == "Approved" via /ask_bot (got ${kw1b && kw1b.customerApprovalStatus})`);
  s.expect(kw1b && !!kw1b.customerApprovalTimestamp, "kw-1 customerApprovalTimestamp is set");
  s.expect(kw1b && kw1b.pinnedDate === true, "kw-1 stays pinned");

  s.step("ar-client-decline: client declines article 2 with a reason");
  await s.goto(`/review-article?${q(A2)}`);
  s.expect(await visible(page.getByText("Article is ready for approval", { exact: true })), "status 'Article is ready for approval' is visible for kw-2");
  await page.getByRole("button", { name: "Decline", exact: true }).click();
  s.expect(await visible(page.getByRole("heading", { name: "Give Feedback" })), "dialog heading 'Give Feedback' is visible");
  await page.getByLabel("Feedback Reason *").selectOption("inaccurate content");
  await page.getByPlaceholder("Start typing here...").fill(DECLINE_COMMENT);
  await s.shot("decline-form");
  await page.getByRole("button", { name: "Save and Decline" }).click();
  s.expect(await visible(page.getByText("Article Declined", { exact: true })), "status 'Article Declined' is visible");
  await s.shot("review-declined");
  const conv2b = await waitDoc(s, CONV(A2), (d) => status(d) === "Declined");
  s.expect(status(conv2b) === "Declined", `article-2 customerApproval.status == "Declined" (got ${status(conv2b)})`);
  s.expect(conv2b && conv2b.customerApproval && conv2b.customerApproval.reason === "inaccurate content", "article-2 customerApproval.reason == 'inaccurate content'");
  s.expect(conv2b && conv2b.customerApproval && conv2b.customerApproval.comment === DECLINE_COMMENT, `article-2 customerApproval.comment == '${DECLINE_COMMENT}'`);
  const kw2b = await waitDoc(s, KW(A2), (d) => d.customerApprovalStatus === "Declined", 45000);
  s.expect(kw2b && kw2b.customerApprovalStatus === "Declined", `kw-2 customerApprovalStatus == "Declined" via /ask_bot (got ${kw2b && kw2b.customerApprovalStatus})`);
  s.expect(kw2b && kw2b.pinnedDate === true && kw2b.pinnedByApproval === true, "kw-2 keeps its approval pin because the agency approval still holds");
}

module.exports = { run };
