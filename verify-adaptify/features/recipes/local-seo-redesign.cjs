// local-seo-redesign: the Local SEO page (/seo/maps) for a GBP-beta site.
// Overview cards and the attention list, then each tab: Rankings with the
// competitor table, Reviews, Posts and Profile with the health checklist.
// The placeholder listings section is gone. Needs the base seed; runs its own.
//
// GET /gbp/insights is answered from INSIGHTS below, because the stats live in
// a backend-only collection that the local stack's browser call cannot reach.
// The numbers mirror a real SiteRank dry run (2026-11-16) plus one unanswered
// review so the attention list has an item to show.

const path = require("path");
const { execFileSync } = require("child_process");

const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");
const PY = path.join(WORK, "article-writer-cloud-repo", "venv", "Scripts", "python.exe");
const SEED = path.join(__dirname, "..", "seeds", "local-seo-redesign.py");
const BOT = "zz-verify-gbp-bot";

const item = (key, label, status, points, max) => ({ key, label, status, points, max });
const INSIGHTS = {
  locationName: "locations/222",
  fetchedAt: new Date().toISOString(),
  current: { views: 61, viewsSearch: 33, viewsMaps: 28, calls: 0, websiteClicks: 0, directions: 0 },
  previous: { views: 63, viewsSearch: 25, viewsMaps: 38, calls: 0, websiteClicks: 1, directions: 15 },
  searchTerms: [{ term: "zz verify roofing", value: 25 }, { term: "roof repair near me", threshold: 15 }],
  health: {
    score: 65,
    photoCount: 0,
    descriptionChars: 611,
    items: [
      item("description", "Business description", "done", 20, 20),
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

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

async function run(s) {
  s.step("seed: GBP site with two heatmap runs and competitors");
  console.log(execFileSync(PY, [SEED], { encoding: "utf8", env: { ...process.env, PYTHONWARNINGS: "ignore" } }).trim());

  await s.page.route("**/gbp/insights**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ insights: INSIGHTS }) }),
  );

  s.step("overview: header, tabs, summary cards");
  await s.goto(`/seo/maps?bot_id=${BOT}`);
  s.expect(await visible(s.page.getByRole("heading", { name: "Local SEO" }), 90000), "page title reads 'Local SEO'");
  s.expect(await visible(s.page.getByRole("tab", { name: "Overview" }), 15000), "tabs are shown for a GBP-beta site");
  s.expect(await visible(s.page.getByText("65/100"), 30000), "Profile health card shows 65/100");
  s.expect(await visible(s.page.getByText("−2 vs previous 28 days")), "views card shows the change as a difference");
  s.expect(await visible(s.page.getByText("1 without a reply")), "reviews card counts the unanswered review");
  s.expect(await visible(s.page.getByText('"roofing contractor"')), "map position card names the tracked keyword");
  s.expect((await s.page.getByText("Missing listings").count()) === 0, "placeholder listings section is gone");
  await s.shot("overview-top");
  await s.page.waitForTimeout(3000);
  const afterLoad = await s.firestore(`bots/${BOT}`);
  s.expect(!afterLoad?.gbpRefreshRequest, "fresh stats start no profile refresh (no gbpRefreshRequest written)");

  s.step("overview: needs your attention");
  s.expect(await visible(s.page.getByText("1 review without a reply")), "attention list leads with the unanswered review");
  s.expect(await visible(s.page.getByText("No photos on the profile")), "attention list names the biggest health gap");
  s.expect((await s.page.getByText("Auto-post is off").count()) === 0, "no auto-post nag when auto-post is on");
  await s.page.getByText("Needs your attention").scrollIntoViewIfNeeded();
  await s.shot("overview-attention");

  s.step("rankings: heatmap and competitors");
  await s.page.getByRole("tab", { name: "Rankings" }).click();
  s.expect(await visible(s.page.getByText("Local ranking map for:"), 30000), "rankings tab shows the heatmap");
  s.expect(await visible(s.page.getByText("Summit Roofing Co"), 30000), "competitor table lists the top competitor");
  s.expect(await visible(s.page.getByText("The top 3 average 123 reviews and 49 photos.")), "top-3 summary line");
  await s.page.getByText("Competitors").first().scrollIntoViewIfNeeded();
  await s.shot("rankings-competitors");

  s.step("reviews tab");
  await s.page.getByRole("tab", { name: "Reviews" }).click();
  s.expect(await visible(s.page.getByText("Dana P."), 15000), "reviews list shows the newest review");
  s.expect(await visible(s.page.getByText("No reply yet")), "unanswered review is marked");
  s.expect(await visible(s.page.getByText("Replied")), "answered review is marked");
  await s.shot("reviews");

  s.step("posts tab");
  await s.page.getByRole("tab", { name: "Posts" }).click();
  s.expect(await visible(s.page.getByText("Auto-post is on.", { exact: false }), 15000), "posts tab states auto-post is on");
  s.expect(await visible(s.page.getByText("Posted to Google Business Profile"), 15000), "recent posts list the posted article");
  await s.shot("posts");

  s.step("profile tab: card and health checklist");
  await s.page.getByRole("tab", { name: "Profile" }).click();
  s.expect(await visible(s.page.getByText("ZZ Verify Roofing").first(), 15000), "profile card shows the business");
  s.expect(await visible(s.page.getByText("4 things to improve")), "health header counts the 4 gaps");
  const gapOrder = await s.page.locator("#local-seo-health li span").allTextContents();
  s.expect(gapOrder.join(",") === "+15 points,+10 points,+5 points,+5 points", `gaps sorted by points to gain: ${gapOrder.join(",")}`);
  s.expect(await visible(s.page.getByText("✓ Business description")), "done items show as tags");
  const recentInCard = await s.page.getByText("Recent posts", { exact: true }).count();
  s.expect(recentInCard === 0, "recent posts no longer repeat inside the profile card");
  await s.page.locator("#local-seo-health").scrollIntoViewIfNeeded();
  await s.shot("profile-health");

  s.step("tab survives reload through the URL");
  await s.goto(`/seo/maps?bot_id=${BOT}&tab=reviews`);
  s.expect(await visible(s.page.getByText("Dana P."), 60000), "?tab=reviews opens the Reviews tab");
}

module.exports = { run };
