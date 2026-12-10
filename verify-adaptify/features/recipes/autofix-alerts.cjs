// autofix-alerts: admin Auto-Fix alerts page, one row per site, detail, resolved tab, rescan.
// Needs the base seed plus seeds/autofix-alerts.py.

const BASE_BOT = "local-test-bot-001";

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

  s.step("alerts-open: admin opens /seo/admin/alerts");
  await page.goto(new URL("/seo/admin/alerts", page.url()).toString());
  s.expect(await visible(page.getByRole("heading", { name: "Auto-Fix alerts" })), "heading 'Auto-Fix alerts' is visible");
  s.expect(await visible(page.getByText("Hurting a customer now")), "overview card 'Hurting a customer now' is visible");
  const list = page.locator("section").first();
  s.expect(await visible(list.getByRole("button", { name: /ZZ Alerts Hurting Co/ })), "list row 'ZZ Alerts Hurting Co'");
  s.expect(await visible(list.getByRole("button", { name: /ZZ Alerts Setup Co/ })), "list row 'ZZ Alerts Setup Co'");
  s.expect(await visible(list.getByRole("button", { name: /Local Test Site/ })), "list row 'Local Test Site'");
  s.expect(await visible(page.getByRole("button", { name: "Open (3)" })), "Open tab counts 3 sites, not 5 alerts");
  const firstRow = list.getByRole("button", { name: /ZZ Alerts|Local Test Site/ }).first();
  const firstText = await firstRow.innerText();
  s.expect(/ZZ Alerts Hurting Co/.test(firstText) && /Hurting customer/.test(firstText),
    "first row is the hurting site with its badge");
  await s.shot("overview-and-list");

  s.step("alerts-detail: open Local Test Site");
  await list.getByRole("button", { name: /Local Test Site/ }).first().click();
  s.expect(await visible(page.getByRole("heading", { name: "Local Test Site" })), "detail heading 'Local Test Site'");
  s.expect(await visible(page.getByText("What happened")), "'What happened' section");
  s.expect(await visible(page.getByText(/Next step:/)), "a 'Next step:' line is shown");
  s.expect(await visible(page.getByText("Unclassified").first()), "old alert without impact shows 'Unclassified'");
  s.expect(await visible(page.getByText("Auto-resolved").first()), "resolved alert of the same site shows in its history");
  s.expect(await visible(page.getByText("Stages now")), "'Stages now' section");
  s.expect(await visible(page.getByText("Ready to apply")), "fix counts loaded");
  await s.shot("detail-local-test-site");

  s.step("alerts-resolved: Resolved tab");
  await page.getByRole("button", { name: /^Resolved \(/ }).click();
  s.expect(await visible(list.getByRole("button", { name: /Local Test Site/ })), "resolved tab lists 'Local Test Site'");
  s.expect(await visible(list.getByText(/Last seen/)), "resolved row says 'Last seen'");
  await s.shot("resolved-tab");
  await page.getByRole("button", { name: /^Open \(/ }).click();

  s.step("alerts-rescan: Rescan with confirm on Local Test Site");
  await list.getByRole("button", { name: /Local Test Site/ }).first().click();
  await page.getByRole("button", { name: "Rescan" }).click();
  s.expect(await visible(page.getByText("Rescan this site?")), "confirm window 'Rescan this site?'");
  await s.shot("rescan-confirm");
  await page.getByRole("button", { name: "Start rescan" }).click();
  s.expect(await visible(page.getByRole("button", { name: "Scan running" })), "button turns to 'Scan running'");
  const bot = await s.firestore(`bots/${BASE_BOT}`);
  const scanStatus = bot && bot.siteFixes && bot.siteFixes.scanStatus;
  s.expect(scanStatus === "starting", `bots/${BASE_BOT}.siteFixes.scanStatus == "starting" (got ${scanStatus})`);
  await s.shot("after-rescan");

  s.step("alerts-resolve: resolve the scan alert");
  const scanCard = page.locator("div.rounded-xl").filter({ hasText: "Homepage fetch failed" }).filter({ hasText: "No impact yet" });
  await scanCard.getByRole("button", { name: "Resolve" }).first().click();
  await page.waitForTimeout(1500);
  const doc = await s.firestore(`siteFixAlerts/${BASE_BOT}_scan`);
  s.expect(doc && doc.resolved === true, `siteFixAlerts/${BASE_BOT}_scan.resolved == true (got ${doc && doc.resolved})`);
  await s.shot("after-resolve");
}

module.exports = { run };
