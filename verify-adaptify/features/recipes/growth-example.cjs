// growth-example: on a new site in agent-led setup, the dashboard's top slot
// shows the growth example (ready, fallback, loading) instead of the setup
// hero, and falls back to the hero when there is no result.
// Needs the base seed plus seeds/growth-example.py. Sign in as the pilot:
//   DRIVE_EMAIL=mathanbuilds@gmail.com DRIVE_PASSWORD=pilot-local-123
// Control (non-pilot viewer): run with GROWTH_CONTROL=1 as test@adaptify.dev.

const BADGE = "What growth looks like";

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

async function open(s, botId) {
  const page = s.page;
  await page.goto(`${new URL(page.url()).origin}/seo/dashboard?bot_id=${botId}`);
  // The Website Overview header proves the dashboard slot has rendered.
  s.expect(await visible(page.getByText("Site Plan"), 60000), `${botId}: dashboard overview loaded`);
}

async function heroShown(page) {
  return visible(page.getByRole("button", { name: /Start setup|Continue setup/ }), 20000);
}

async function control(s) {
  const page = s.page;
  s.step("ge-control: a non-pilot viewer keeps the setup hero on a site with a ready example");
  await open(s, "zz-growth-ready");
  s.expect(await heroShown(page), "setup hero is shown");
  s.expect((await page.getByText(BADGE).count()) === 0, "no growth example card");
  await s.shot("control-hero");

  s.step("ge-control-progress: a non-pilot viewer keeps the normal overview on a site in setup");
  await open(s, "zz-growth-progress");
  s.expect(await visible(page.getByText("Configuration checklist")), "checklist is shown");
  s.expect((await page.getByText(BADGE).count()) === 0, "no growth example card");
  await s.shot("control-progress");
}

async function charts(page) {
  await page.waitForTimeout(1500);
  return page.locator(".recharts-area-curve").count();
}

async function heading(page, pattern) {
  return visible(page.getByRole("heading", { name: pattern }));
}

async function run(s) {
  if (process.env.GROWTH_CONTROL) return control(s);
  const page = s.page;

  s.step("ge-ready: a niche example whose DR did not rise; the standard DR renders like the others");
  await open(s, "zz-growth-ready");
  s.expect(await visible(page.getByText(BADGE, { exact: true })), "Growth outlook badge");
  s.expect(
    await heading(page, /A similar HVAC business grew clicks 97%, impressions 601% and Domain Rating by 3 points in 14 months/),
    "headline: a similar business, all three numbers, the months",
  );
  s.expect(
    await visible(page.getByText("Based on a similar HVAC business and typical results. Windy City HVAC could follow the same path.")),
    "line under it does not claim all-real data and names the client",
  );
  s.expect(await visible(page.getByText("Clicks per month")), "clicks row");
  s.expect(await visible(page.getByText("Impressions per month")), "impressions row");
  s.expect((await charts(page)) >= 3, "three lines in one chart");
  s.expect((await page.getByText("typical", { exact: true }).count()) === 0, "no 'typical' tag");
  const card = await page.getByText(BADGE, { exact: true }).first().locator("xpath=ancestor::div[contains(@class,'rounded-xl')][1]").innerText();
  s.expect(!/adaptify/i.test(card), "card copy carries no Adaptify name");
  s.expect(!(await heroShown(page)), "setup hero is replaced");
  await s.shot("ready-standard-dr");

  s.step("ge-fallback: no example fits, a first-year projection of all three");
  await open(s, "zz-growth-fallback");
  s.expect(
    await heading(page, /Sites like Lakeside Bakery typically grow clicks 48%, impressions 36% and Domain Rating by 3 points in their first year/),
    "projection headline names the client",
  );
  s.expect(await visible(page.getByText("Based on typical first-year results for new sites.")), "projection line");
  s.expect((await charts(page)) >= 3, "projection chart");
  await s.shot("fallback-projection");

  s.step("ge-loading: a running request shows the loading state");
  await open(s, "zz-growth-loading");
  s.expect(await visible(page.getByText("Finding a similar business to show you")), "loading state is shown");
  s.expect(!(await heroShown(page)), "setup hero is replaced while loading");
  await s.shot("loading");

  s.step("ge-progress: setup started but unfinished, the card takes the whole overview");
  await open(s, "zz-growth-progress");
  s.expect(await heading(page, /A similar HVAC business grew clicks 97% and impressions 601% in 14 months/), "older card headline");
  s.expect((await page.getByText("Configuration checklist").count()) === 0, "no configuration checklist");
  s.expect((await page.getByText("Technical SEO Audit").count()) === 0, "no Technical SEO Audit card");
  s.expect((await page.getByText(/Set up the client.s website/).count()) === 0, "no set-up-the-site box");
  s.expect(await visible(page.getByText("Website Settings")), "Website Settings button stays");
  await s.shot("progress-takeover");

  s.step("ge-dr: an example whose three metrics all grew");
  await open(s, "zz-growth-dr");
  s.expect(
    await heading(page, /A similar HVAC business grew clicks 103%, impressions 645% and Domain Rating by 4 points in 14 months/),
    "all-real headline",
  );
  s.expect(
    await visible(page.getByText("Real Google results from an HVAC business we write for. George Brazil HVAC Test could follow the same path.")),
    "all-real line",
  );
  s.expect((await charts(page)) >= 3, "three lines in one chart");
  await s.shot("domain-rating");

  s.step("ge-none: a site with no result keeps the setup hero");
  await open(s, "zz-growth-none");
  s.expect(await heroShown(page), "setup hero is shown");
  s.expect((await page.getByText(BADGE, { exact: true }).count()) === 0, "no growth card");
  await s.shot("no-result-hero");
}

module.exports = { run };
