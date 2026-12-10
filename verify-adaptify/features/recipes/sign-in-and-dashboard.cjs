// sign-in-and-dashboard: portfolio, site dashboard, switcher, brand-new site.
// Needs the base seed plus seeds/sign-in-and-dashboard.py.

const BASE_BOT = "local-test-bot-001";
const SWITCH_BOT = "zz-verify-switch-bot";

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

async function run(s) {
  const page = s.page;

  s.step("dash-login: session signed in and landed on /seo/dashboard");
  s.expect(/\/seo\/dashboard/.test(page.url()), `landed on /seo/dashboard (url=${page.url()})`);

  s.step("dash-portfolio: list of websites");
  s.expect(await visible(page.getByRole("heading", { name: "Your websites" })), "heading 'Your websites' is visible");
  const siteLink = page.getByRole("link", { name: /Local Test Site/ });
  s.expect(await visible(siteLink), "portfolio row link 'Local Test Site' is visible");
  s.expect(await visible(page.getByText("https://example.com")), "portfolio row shows https://example.com");
  await s.shot("portfolio");

  s.step("dash-open-site: open Local Test Site");
  await siteLink.first().click();
  await page.waitForURL(new RegExp(`bot_id=${BASE_BOT}`), { timeout: 30000 });
  s.expect(page.url().includes(`bot_id=${BASE_BOT}`), `url has bot_id=${BASE_BOT}`);
  s.expect(await visible(page.getByText("Website Overview", { exact: true })), "'Website Overview' is visible");
  s.expect(await visible(page.getByText("Configuration checklist:")), "'Configuration checklist:' is visible");
  s.expect(await visible(page.getByRole("button", { name: "Site Plan" })), "button 'Site Plan' is visible");
  s.expect(await visible(page.getByRole("button", { name: "Website Settings" })), "button 'Website Settings' is visible");
  s.expect(await visible(page.getByText("Technical SEO Audit")), "'Technical SEO Audit' card is visible");
  s.expect(await visible(page.getByText("Set up the client's website")), "setup card 'Set up the client's website' is visible (PROGRESS)");
  await s.shot("site-dashboard");

  const bot = await s.firestore(`bots/${BASE_BOT}`);
  s.expect(bot && bot.status === "ready", `bots/${BASE_BOT}.status == "ready" (got ${bot && bot.status})`);
  s.expect(bot && bot.autoPublishEvery === 7, `bots/${BASE_BOT}.autoPublishEvery == 7 (got ${bot && bot.autoPublishEvery})`);

  s.step("dash-switcher: open the header switcher and pick the second site");
  const switcher = page.locator('[data-perf="seo-company-switcher"]');
  s.expect(await visible(switcher), "header switcher is visible");
  await switcher.first().click();
  const secondLink = page.locator('[data-perf="seo-company-switcher-list"]').getByRole("link", { name: /ZZ Verify Second Site/ });
  s.expect(await visible(secondLink), "switcher list has 'ZZ Verify Second Site'");
  await s.shot("switcher-open");
  await secondLink.first().click();
  await page.waitForURL(new RegExp(`bot_id=${SWITCH_BOT}`), { timeout: 30000 });
  s.expect(page.url().includes(`bot_id=${SWITCH_BOT}`), `url has bot_id=${SWITCH_BOT}`);
  s.expect(await visible(switcher.getByText("ZZ Verify Second Site")), "switcher shows 'ZZ Verify Second Site'");

  s.step("dash-blocked: brand-new site shows setup placeholders");
  s.expect(
    await visible(page.getByText("Your keyword clusters and scheduled articles will show up here once content is set up.")),
    "Content Plan placeholder text is visible",
  );
  s.expect((await page.getByText("Website Overview", { exact: true }).count()) === 0, "'Website Overview' title is hidden for a BLOCKED site");
  await s.shot("second-site");

  const second = await s.firestore(`bots/${SWITCH_BOT}`);
  s.expect(second && second.companyName === "ZZ Verify Second Site", `bots/${SWITCH_BOT}.companyName == "ZZ Verify Second Site"`);
}

module.exports = { run };
