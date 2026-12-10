// directory-listings: Local SEO Listings tab and the Directory Listings admin
// queue. As the seeded admin: the tab shows the Google details and the
// ADMIN ONLY request button; a request writes `directoryListings`; the queue
// shows it; the VA sets In progress with counts, then Needs attention with an
// agency note; the Listings tab shows each state.

const path = require("path");
const { execFileSync } = require("child_process");

const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");
const PY = path.join(WORK, "article-writer-cloud-repo", "venv", "Scripts", "python.exe");
const SEED = path.join(__dirname, "..", "seeds", "local-seo-redesign.py");
const FS = path.join(WORK, "dev", "drive", "fs.py");
const BOT = "zz-verify-gbp-bot";

const INSIGHTS = {
  locationName: "locations/222",
  fetchedAt: new Date().toISOString(),
  current: { views: 0, viewsSearch: 0, viewsMaps: 0, calls: 0, websiteClicks: 0, directions: 0 },
  previous: { views: 0, viewsSearch: 0, viewsMaps: 0, calls: 0, websiteClicks: 0, directions: 0 },
  searchTerms: [],
  health: { score: 70, photoCount: 0, descriptionChars: 300, items: [] },
  reviews: { average: 4.5, total: 2, unanswered: 0, latest: [] },
};

const py = (args) =>
  execFileSync(PY, args, { encoding: "utf8", env: { ...process.env, PYTHONWARNINGS: "ignore" } }).trim();

function listing() {
  const out = py([FS, "get", `bots/${BOT}`, "directoryListings"]);
  const start = out.indexOf("{");
  const parsed = start >= 0 ? JSON.parse(out.slice(start)) : {};
  return parsed.directoryListings ?? parsed;
}

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

async function run(s) {
  s.step("seed: connected GBP site, no listing request");
  console.log(py([SEED]));
  await s.page.route("**/gbp/insights**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ insights: INSIGHTS, drafts: {} }) }),
  );

  s.step("listings tab before a request");
  await s.goto(`/seo/maps?bot_id=${BOT}&tab=listings`);
  const panel = s.page.locator("#local-seo-panel-listings");
  s.expect(await visible(panel, 90000), "Listings tab panel loads");
  s.expect(await visible(s.page.getByRole("tab", { name: "Listings" })), "Listings tab shows for an admin");
  s.expect(await visible(panel.getByText("ZZ Verify Roofing")), "business name from the Google profile");
  s.expect(await visible(panel.getByText("(704) 555-0100")), "phone from the Google profile");
  s.expect(await visible(panel.getByText("ADMIN ONLY")), "request button sits in the ADMIN ONLY box");
  await s.shot("listings-before-request");

  s.step("request listings");
  await panel.getByRole("button", { name: "Get listed in directories" }).click();
  s.expect(await visible(s.page.getByTestId("directory-listings-status")), "status card appears");
  s.expect(await visible(panel.getByText("Requested", { exact: true })), "status reads Requested");
  s.expect((await panel.getByText("ADMIN ONLY").count()) === 0, "request box is gone after the request");
  const requested = listing();
  s.expect(requested.status === "requested", `Firestore status is requested (${requested.status})`);
  s.expect(requested.details?.name === "ZZ Verify Roofing", "Firestore details copied from the profile");
  s.expect(Array.isArray(requested.details?.hours) && requested.details.hours.length > 0, "hours copied");
  await s.shot("listings-requested");

  s.step("admin queue shows the request");
  await s.goto(`/seo/admin/content?tab=directoryListings`);
  s.expect(await visible(s.page.getByText("Directory Listings").first(), 60000), "queue heading");
  const row = s.page.getByText("ZZ Verify Roofing").first();
  s.expect(await visible(row), "request row in the queue");
  await row.click();
  s.expect(await visible(s.page.getByText("12 Main St, Charlotte, NC 28202")), "address card in the expanded row");
  await s.shot("queue-expanded");

  s.step("VA sets In progress, 3 of 45, with an agency note");
  await s.page.getByRole("button", { name: "In progress", exact: true }).click();
  await s.page.getByLabel("Directories live").fill("3");
  await s.page.getByLabel("Directories total").fill("45");
  await s.page.getByRole("button", { name: "Save", exact: true }).click();
  await s.page.waitForTimeout(1500);
  let saved = listing();
  s.expect(saved.status === "in_progress", `Firestore status in_progress (${saved.status})`);
  s.expect(saved.liveCount === 3 && saved.totalCount === 45, "Firestore counts 3 of 45");
  s.expect(Boolean(saved.updatedBy), "updatedBy recorded");
  await s.shot("queue-in-progress");

  s.step("bad counts are refused");
  await s.page.getByLabel("Directories live").fill("50");
  await s.page.getByRole("button", { name: "Save", exact: true }).click();
  s.expect(await visible(s.page.getByText("Live can't be more than the total.")), "live > total refused");
  s.expect(listing().liveCount === 3, "Firestore unchanged after a refused save");
  await s.page.getByLabel("Directories live").fill("3");

  s.step("agency sees In progress with the count");
  await s.goto(`/seo/maps?bot_id=${BOT}&tab=listings`);
  s.expect(await visible(panel.getByText("In progress", { exact: true }), 90000), "agency status In progress");
  s.expect(await visible(panel.getByText("3 of 45 directories live")), "agency count text");
  await s.shot("listings-in-progress");

  s.step("VA sets Needs attention with a note");
  await s.goto(`/seo/admin/content?tab=directoryListings`);
  await s.page.getByText("ZZ Verify Roofing").first().click();
  await s.page.getByRole("button", { name: "Needs attention", exact: true }).click();
  await s.page.getByPlaceholder("The agency sees this. Never mention Synup.").fill("Yelp will call the business to confirm the listing.");
  await s.page.getByRole("button", { name: "Save", exact: true }).click();
  await s.page.waitForTimeout(1500);
  saved = listing();
  s.expect(saved.status === "needs_attention", `Firestore status needs_attention (${saved.status})`);
  s.expect(saved.liveCount === 3, "counts kept when only status and note changed");

  s.step("agency sees the note");
  await s.goto(`/seo/maps?bot_id=${BOT}&tab=listings`);
  s.expect(await visible(panel.getByText("Needs attention", { exact: true }), 90000), "agency status Needs attention");
  s.expect(await visible(panel.getByText("Yelp will call the business to confirm the listing.")), "agency note shown");
  const text = await panel.innerText();
  s.expect(!/adaptify|synup/i.test(text), "no Adaptify or Synup in the agency panel");
  await s.shot("listings-needs-attention");
}

module.exports = { run };
