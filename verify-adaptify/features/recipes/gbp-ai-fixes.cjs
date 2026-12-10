// gbp-ai-fixes: AI drafts on the Local SEO page. Overview counts, the Reviews
// tab draft reply (edit + post), the Profile tab editors (description,
// categories with a removal, services dismissed), and the drafting placeholder
// and its 5-minute timeout. Needs the base seed; runs its own.
//
// GET /gbp/insights and POST /gbp/drafts/* are answered here, because drafts
// live in a backend-only doc and approving would call Google. The recipe
// records each POST body so the checks prove what the page sends.

const path = require("path");
const { execFileSync } = require("child_process");

const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");
const PY = path.join(WORK, "article-writer-cloud-repo", "venv", "Scripts", "python.exe");
const SEED = path.join(__dirname, "..", "seeds", "gbp-ai-fixes.py");
const BOT = "zz-verify-gbp-bot";

const item = (key, label, status, points, max) => ({ key, label, status, points, max });
const INSIGHTS = {
  locationName: "locations/222",
  fetchedAt: new Date().toISOString(),
  current: { views: 61, viewsSearch: 33, viewsMaps: 28, calls: 0, websiteClicks: 0, directions: 0 },
  previous: { views: 63, viewsSearch: 25, viewsMaps: 38, calls: 0, websiteClicks: 1, directions: 15 },
  searchTerms: [{ term: "zz verify roofing", value: 25 }],
  health: {
    score: 55,
    photoCount: 0,
    descriptionChars: 120,
    items: [
      item("description", "Business description", "weak", 10, 20),
      item("primaryCategory", "Primary category", "done", 10, 10),
      item("extraCategories", "Extra categories", "missing", 0, 5),
      item("phone", "Phone number", "done", 10, 10),
      item("website", "Website", "done", 10, 10),
      item("hours", "Opening hours", "done", 10, 10),
      item("photos", "Photos", "missing", 0, 15),
      item("services", "Services", "missing", 0, 10),
      item("reviews", "Reviews", "weak", 5, 10),
    ],
  },
  reviews: {
    average: 4.5,
    total: 2,
    unanswered: 1,
    latest: [
      { reviewId: "r2", stars: 4, comment: "Quick to come out after the storm. Fair price.", reviewer: "Dana P.", createTime: "2026-11-10T15:00:00Z", replied: false },
      { reviewId: "r1", stars: 5, comment: "Fixed our leak in one visit.", reviewer: "Ryan T.", createTime: "2026-10-05T10:00:00Z", replied: true },
    ],
  },
};
const DRAFTS = {
  locationName: "locations/222",
  profile: {
    description: {
      status: "ready",
      before: "Roofing in Riverton.",
      proposed: "ZZ Verify Roofing is a family-run roofer in Riverton. We repair leaks, replace shingle and metal roofs, and help after storms.",
    },
    categories: {
      status: "ready",
      candidates: ["categories/gcid:gutter_cleaning_service", "categories/gcid:siding_contractor"],
      proposed: [
        { name: "categories/gcid:gutter_cleaning_service", displayName: "Gutter cleaning service", reason: "2 of the top 3 competitors use it." },
        { name: "categories/gcid:siding_contractor", displayName: "Siding contractor", reason: "Your site writes about siding repairs." },
      ],
    },
    services: {
      status: "ready",
      proposed: [
        { serviceTypeId: "job_type_id:roof_repair", displayName: "Roof repair", description: "We find and fix leaks fast." },
        { serviceTypeId: null, displayName: "Storm damage help", description: "We help with storm damage claims." },
      ],
    },
  },
  reviews: {
    r2: { status: "ready", stars: 4, reviewer: "Dana P.", proposed: "Thanks, Dana! We are glad we could help so soon after the storm." },
  },
};

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

function seed(mode) {
  console.log(execFileSync(PY, [SEED, mode], { encoding: "utf8", env: { ...process.env, PYTHONWARNINGS: "ignore" } }).trim());
}

async function run(s) {
  s.step("seed: GBP site, no drafting run");
  seed("none");

  const posts = [];
  let drafts = DRAFTS;
  await s.page.route("**/gbp/insights**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ insights: INSIGHTS, drafts }) }),
  );
  await s.page.route("**/gbp/drafts/**", (route) => {
    const request = route.request();
    const body = JSON.parse(request.postData() || "{}");
    posts.push({ url: request.url(), body });
    const answer = request.url().includes("/apply")
      ? { status: "applied" }
      : request.url().includes("/rewrite")
        ? { draft: { status: "ready", before: "Roofing in Riverton.", proposed: "Rewritten: ZZ Verify Roofing fixes roofs across Riverton." } }
        : { status: "dismissed" };
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(answer) });
  });

  s.step("overview: drafts replace the gaps they fix");
  await s.goto(`/seo/maps?bot_id=${BOT}`);
  s.expect(await visible(s.page.getByText("1 reply drafted, ready to approve"), 90000), "overview counts the drafted reply");
  s.expect(await visible(s.page.getByText("3 profile fixes ready")), "overview counts the profile fixes");
  s.expect((await s.page.getByText("1 review without a reply").count()) === 0, "drafted reply replaces 'without a reply'");
  await s.page.getByText("Needs your attention").scrollIntoViewIfNeeded();
  await s.shot("overview-drafts");

  s.step("reviews: edit and post the drafted reply");
  await s.page.getByRole("tab", { name: "Reviews" }).click();
  const reply = s.page.getByLabel("Suggested reply");
  s.expect(await visible(reply, 15000), "unanswered review shows its drafted reply");
  s.expect((await reply.inputValue()).startsWith("Thanks, Dana!"), "textarea holds the draft");
  await s.shot("reviews-draft");
  await reply.fill("Thanks, Dana! Glad we could help right after the storm.");
  await s.page.getByRole("button", { name: "Post reply" }).click();
  s.expect(await visible(s.page.getByText("Reply posted. It can take a while to show on Google.")), "row confirms the reply");
  const replyPost = posts.find((p) => p.url.includes("/apply") && p.body.kind === "review");
  s.expect(replyPost?.body.key === "r2" && replyPost?.body.edited === "Thanks, Dana! Glad we could help right after the storm.",
    `apply sent the edited reply for r2 (${JSON.stringify(replyPost?.body)})`);
  await s.shot("reviews-posted");

  s.step("profile: description editor");
  await s.page.getByRole("tab", { name: "Profile" }).click();
  const reviewFix = s.page.getByRole("button", { name: "Review AI fix" });
  s.expect(await visible(reviewFix, 15000), "gaps with drafts offer Review AI fix");
  s.expect((await reviewFix.count()) === 3, `three gaps offer a fix (${await reviewFix.count()})`);
  s.expect(await visible(s.page.getByText("Optimization steps")), "profile tab shows the optimization steps");
  s.expect(await visible(s.page.getByText("Business details")), "business details section is there, closed");
  await s.page.evaluate(() => window.scrollTo(0, 0));
  await s.shot("profile-tab");
  const fixIn = (title) => s.page.locator("li", { hasText: title }).getByRole("button", { name: "Review AI fix" });
  await fixIn("Business description is short").click();
  s.expect(await visible(s.page.getByRole("dialog")), "editor opens as a modal");
  s.expect(await visible(s.page.getByLabel("Suggested description")), "description editor opens");
  s.expect(await visible(s.page.getByText("Roofing in Riverton.")), "editor shows what is on Google now");
  await s.page.locator("#local-seo-health").scrollIntoViewIfNeeded();
  await s.shot("profile-description-editor");
  s.step("profile: Write again, close, reopen keeps the rewritten draft");
  await s.page.getByRole("button", { name: "Write again" }).click();
  s.expect(await visible(s.page.getByText("Rewritten: ZZ Verify Roofing")), "Write again shows the new draft");
  await s.page.getByRole("dialog").getByRole("button", { name: "Close" }).last().click();
  s.expect((await s.page.getByRole("dialog").count()) === 0, "footer Close closes the modal");
  await fixIn("Business description is short").click();
  s.expect((await s.page.getByLabel("Suggested description").inputValue()).startsWith("Rewritten:"), "reopened modal shows the rewritten draft, not the old one");
  await s.page.getByRole("button", { name: "Approve and send" }).click();
  s.expect(await visible(s.page.getByText("Sent to Google. It can take a while to show.")), "description sent: modal closed, row says Sent to Google.");
  const descPost = posts.find((p) => p.url.includes("/apply") && p.body.kind === "description");
  s.expect(String(descPost?.body.edited).startsWith("Rewritten:"), "approve sent the rewritten text");

  s.step("profile: remove one category, then send");
  s.expect((await fixIn("Business description is short").count()) === 0, "sent description no longer offers a fix");
  await fixIn("No extra categories").click();
  s.expect(await visible(s.page.getByText("Gutter cleaning service")), "categories editor lists the picks");
  await s.page.getByRole("button", { name: "Remove Siding contractor" }).click();
  await s.shot("profile-categories-editor");
  await s.page.getByRole("button", { name: "Approve and send" }).click();
  await s.page.waitForTimeout(500);
  const categoriesPost = posts.find((p) => p.url.includes("/apply") && p.body.kind === "categories");
  s.expect(JSON.stringify(categoriesPost?.body.edited) === JSON.stringify(["categories/gcid:gutter_cleaning_service"]),
    `apply sent only the kept category (${JSON.stringify(categoriesPost?.body.edited)})`);

  s.step("profile: close the services draft without sending");
  await fixIn("No services listed").click();
  s.expect(await visible(s.page.getByText("Suggested from your website. Remove any you don't offer.")), "services editor says they are suggestions");
  await s.shot("profile-services-editor");
  await s.page.getByRole("dialog").getByRole("button", { name: "Close" }).last().click();
  await s.page.waitForTimeout(500);
  s.expect((await s.page.getByRole("dialog").count()) === 0, "X closes the services modal");
  s.expect(!posts.some((p) => p.body.kind === "services"), "closing sends nothing for services");
  s.expect(await visible(fixIn("No services listed")), "closed draft stays: row still offers Review AI fix");
  s.expect((await s.page.getByText("Ignore suggestion").count()) === 0, "no Ignore suggestion button anywhere");

  s.step("drafting run in progress: placeholders");
  drafts = { locationName: "locations/222", profile: {}, reviews: {} };
  seed("running");
  await s.goto(`/seo/maps?bot_id=${BOT}&tab=reviews`);
  s.expect(await visible(s.page.getByText("New review found. Writing a reply…"), 60000), "reviews tab shows the writing placeholder");
  await s.shot("reviews-writing");
  await s.page.getByRole("tab", { name: "Overview" }).click();
  s.expect(await visible(s.page.getByText("Writing 1 reply…")), "overview shows the writing line");
  await s.page.getByRole("tab", { name: "Profile" }).click();
  s.expect(await visible(s.page.getByText("Writing a fix…")), "profile shows writing on the services gap");

  s.step("stuck drafting run: timeout message instead of a spinner");
  seed("stuck");
  await s.goto(`/seo/maps?bot_id=${BOT}&tab=reviews`);
  s.expect(await visible(s.page.getByText("Drafts are taking longer than usual. Refresh the profile to try again."), 60000), "timeout message shows");
  s.expect((await s.page.getByText("New review found. Writing a reply…").count()) === 0, "no endless placeholder");
  await s.shot("reviews-timeout");
  seed("none");
}

module.exports = { run };
