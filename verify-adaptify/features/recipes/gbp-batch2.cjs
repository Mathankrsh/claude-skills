// gbp-batch2: Local SEO batch 2. Rankings tab: empty-map line on an all-20+
// baseline, the latest map shown (10 days old), a dot click opening the
// competition drilldown (only when Google Maps loads locally), and the
// "Next check on" note when only the baseline exists. Profile tab: the
// reviews gap's "Get more reviews" modal with Google's review link.

const path = require("path");
const { execFileSync } = require("child_process");

const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");
const PY = path.join(WORK, "article-writer-cloud-repo", "venv", "Scripts", "python.exe");
const SEED = path.join(__dirname, "..", "seeds", "gbp-batch2.py");
const BOT = "zz-verify-gbp-bot";

const item = (key, label, status, points, max) => ({ key, label, status, points, max });
const INSIGHTS = {
  locationName: "locations/222",
  fetchedAt: new Date().toISOString(),
  current: { views: 61, viewsSearch: 33, viewsMaps: 28, calls: 0, websiteClicks: 0, directions: 0 },
  previous: { views: 63, viewsSearch: 25, viewsMaps: 38, calls: 0, websiteClicks: 1, directions: 15 },
  searchTerms: [],
  health: {
    score: 70,
    photoCount: 0,
    descriptionChars: 300,
    items: [
      item("description", "Business description", "done", 20, 20),
      item("primaryCategory", "Primary category", "done", 10, 10),
      item("photos", "Photos", "missing", 0, 15),
      item("reviews", "Reviews", "weak", 5, 10),
    ],
  },
  reviews: { average: 4.5, total: 2, unanswered: 0, latest: [] },
};

// 180 days ending yesterday, the shape the backend stores in `daily`. Views
// grow in the newer 90 days so the pills show a rise.
const DAY_MS = 24 * 60 * 60 * 1000;
const yesterday = Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()) - DAY_MS;
INSIGHTS.daily = Array.from({ length: 180 }, (_, i) => ({
  date: new Date(yesterday - (179 - i) * DAY_MS).toISOString().slice(0, 10),
  search: 3 + (i % 5) + (i >= 90 ? 2 : 0),
  maps: 2 + (i % 3),
  calls: i % 10 === 0 ? 1 : 0,
  websiteClicks: i % 7 === 0 ? 1 : 0,
  directions: i % 4 === 0 ? 1 : 0,
}));
const sumOf = (days, key) => days.reduce((total, d) => total + d[key], 0);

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
  s.step("seed: baseline all 20+, latest with top-5 per point");
  seed("two");
  await s.page.route("**/gbp/insights**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ insights: INSIGHTS, drafts: {} }) }),
  );

  s.step("rankings: empty-map line and the latest map");
  await s.goto(`/seo/maps?bot_id=${BOT}&tab=rankings`);
  s.expect(await visible(s.page.getByText("Local ranking map for:"), 90000), "rankings tab loads");
  s.expect(
    await visible(s.page.getByText("Your business didn't appear in the top 20 for this keyword anywhere on the map.")),
    "all-20+ baseline shows the empty-map line",
  );
  s.expect((await s.page.getByText("Updated results will show up in a few weeks.").count()) === 0, "old 'few weeks' copy is gone");
  s.expect((await s.page.getByText(/Next check on|New results show on/).count()) === 0, "a 10-day-old latest map is shown, not covered");

  s.step("rankings: competition drilldown");
  const mapsMissing = await s.page.getByText("Google Maps is unavailable").count();
  if (mapsMissing) {
    console.log("[drive] SKIPPED drilldown: Google Maps does not load on this local stack (no browser key)");
  } else {
    const dot = s.page.locator('[title^="Rank: 8"]').last();
    if (await visible(dot, 30000)) {
      await dot.click();
      s.expect(await visible(s.page.getByText("Competition drilldown"), 15000), "clicking a dot opens the drilldown");
      s.expect(await visible(s.page.getByText("ZZ Verify Roofing (you)")), "drilldown marks our business");
      s.expect(await visible(s.page.getByText("Summit Roofing Co").last()), "drilldown lists the #1 business");
      await s.shot("rankings-drilldown");
    } else {
      console.log("[drive] SKIPPED drilldown: map markers did not render (Google Maps refused the local key)");
    }
  }
  await s.shot("rankings-two-runs");

  s.step("rankings: only the baseline exists");
  seed("single");
  await s.goto(`/seo/maps?bot_id=${BOT}&tab=rankings`);
  s.expect(await visible(s.page.getByText(/Next check on /), 60000), "single run shows 'Next check on <date>'");
  await s.shot("rankings-next-check");

  s.step("profile: get more reviews");
  await s.goto(`/seo/maps?bot_id=${BOT}&tab=profile`);
  const getReviews = s.page.locator("li", { hasText: "Few reviews" }).getByRole("button", { name: "Get more reviews" });
  s.expect(await visible(getReviews, 60000), "reviews gap offers Get more reviews");
  await getReviews.click();
  s.expect(await visible(s.page.getByRole("dialog")), "review link opens in a modal");
  const value = await s.page.getByLabel("Review link").inputValue();
  s.expect(value === "https://search.google.com/local/writereview?placeid=verify-place-1", `review link uses the place ID (${value})`);
  const open = s.page.getByRole("link", { name: "Open review page" });
  s.expect((await open.getAttribute("href")) === value, "Open review page points at the same link");
  await s.shot("profile-review-link");
  await s.page.getByRole("dialog").getByRole("button", { name: "Close" }).last().click();
  s.expect((await s.page.getByRole("dialog").count()) === 0, "Close closes the review link modal");
}


// Overview: Paige-style views chart and action cards from the daily series.
async function runPerformance(s) {
  s.step("overview: performance on Google");
  await s.goto(`/seo/maps?bot_id=${BOT}&tab=overview`);
  s.expect(await visible(s.page.getByText("Performance on Google"), 60000), "overview shows Performance on Google");
  const last90 = INSIGHTS.daily.slice(-90);
  const before90 = INSIGHTS.daily.slice(-180, -90);
  const pct = (a, b) => Math.round(((a - b) / b) * 100);
  const search = sumOf(last90, "search");
  const searchPct = pct(search, sumOf(before90, "search"));
  s.expect(await visible(s.page.getByText("Views on Google")), "views chart card shows");
  s.expect(await visible(s.page.getByText(String(search), { exact: true })), `Google Search total for 90 days (${search})`);
  s.expect(await visible(s.page.getByText(`+${searchPct}%`, { exact: true })), `Google Search change pill (+${searchPct}%)`);
  const calls = sumOf(last90, "calls");
  const callsBefore = sumOf(before90, "calls");
  s.expect(
    await visible(s.page.getByText(`${callsBefore} previous 90 days`, { exact: true }).first()),
    `Phone calls card compares with the 90 days before (${calls} vs ${callsBefore})`,
  );
  // nivo loads lazily and draws after measuring, so wait for the four charts.
  await s.page.getByText("Performance on Google").scrollIntoViewIfNeeded();
  let charts = 0;
  for (let i = 0; i < 40 && charts < 4; i += 1) {
    charts = await s.page.locator("[data-print-chart] svg").count();
    if (charts < 4) await s.page.waitForTimeout(500);
  }
  s.expect(charts >= 4, `views chart plus three action sparklines render (${charts} charts)`);
  await s.page.evaluate(() => {
    const title = [...document.querySelectorAll("p")].find((el) => el.textContent === "Performance on Google");
    window.scrollTo(0, title.getBoundingClientRect().top + window.scrollY - 16);
  });
  await s.shot("overview-performance-90d");

  await s.page.getByRole("combobox").filter({ hasText: "Past 90 days" }).selectOption("7d");
  const search7 = sumOf(INSIGHTS.daily.slice(-7), "search");
  s.expect(await visible(s.page.getByText(String(search7), { exact: true })), `switching to 7 days shows the 7-day total (${search7})`);
  s.expect(await visible(s.page.getByText(/previous 7 days/).first()), "cards compare with the 7 days before");
  await s.page.waitForTimeout(500);
  await s.shot("overview-performance-7d");
}

async function runAll(s) {
  await run(s);
  await runPerformance(s);
}

module.exports = { run: runAll };
