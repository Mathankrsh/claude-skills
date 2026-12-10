// autofix-health: the Auto-Fix health monitor at /seo/admin/alerts.
// Needs the base seed plus seeds/autofix-health.py run BEFORE the drive (the
// admin claim must be on the token the session signs in with). The seed
// writes bots; the real /train_bot hook computes siteFixHealth for them.

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

const BOTS = ["zz-health-ours", "zz-health-customer", "zz-health-unsure", "zz-health-ok"];

async function run(s) {
  const page = s.page;

  s.step("backend: the /train_bot hook wrote one health doc per seeded site");
  const health = {};
  for (let i = 0; i < 60 && Object.keys(health).length < BOTS.length; i += 1) {
    for (const bot of BOTS) {
      if (!health[bot]) {
        const doc = await s.firestore(`siteFixHealth/${bot}`);
        if (doc && doc.queue) health[bot] = doc;
      }
    }
    if (Object.keys(health).length < BOTS.length) await page.waitForTimeout(2000);
  }
  s.expect(health["zz-health-ours"]?.queue === "us", `ours site queue is us (got ${health["zz-health-ours"]?.queue})`);
  s.expect(health["zz-health-customer"]?.queue === "customer", "firewall site queue is customer");
  s.expect(health["zz-health-unsure"]?.queue === "unknown", "unreadable-homepage site queue is unknown");
  s.expect(health["zz-health-ok"]?.queue === "healthy", "clean site queue is healthy");
  s.expect(health["zz-health-unsure"]?.stages?.install?.cause?.code === "install.unreadable",
    "unsure site: Install cause is install.unreadable, not plugin missing");
  s.expect(health["zz-health-unsure"]?.hurts === false, "unsure site is not marked as missing fixes");

  s.step("sites: queue cards and list");
  await page.goto(new URL("/seo/admin/alerts", page.url()).toString());
  s.expect(await visible(page.getByRole("heading", { name: "Auto-Fix health" })), "heading 'Auto-Fix health'");
  for (const label of ["Our bugs", "Customer action", "Can't tell", "Healthy"]) {
    s.expect(await visible(page.getByRole("button", { name: new RegExp(label) })), `queue card '${label}'`);
  }
  const list = page.locator("section").first();
  s.expect(await visible(list.getByRole("button", { name: /ZZ Health Ours/ })), "list row 'ZZ Health Ours'");
  const firstRow = await list.getByRole("button", { name: /ZZ Health|Local Test/ }).first().innerText();
  s.expect(/ZZ Health Ours/.test(firstRow), "first row is our bug with fixes missing on site");
  await s.shot("sites-overview");

  s.step("detail: our bug shows the evidence, log search and ticket");
  await list.getByRole("button", { name: /ZZ Health Ours/ }).first().click();
  s.expect(await visible(page.getByText("Fixes do not show where our script runs")), "cause title for show.not_showing");
  s.expect(await visible(page.getByText("A red barn at dusk")), "evidence shows the expected alt text");
  s.expect(await visible(page.getByRole("button", { name: "Copy log search" })), "Copy log search button");
  s.expect(await visible(page.getByRole("link", { name: "Open failing page" })), "Open failing page link");
  s.expect(await page.getByLabel("Ticket link").first().inputValue() === "https://example.com/ticket/alt-not-showing",
    "ticket link from siteFixCauses is shown");
  await s.shot("detail-our-bug");

  s.step("detail: customer cause has a message to copy");
  await list.getByRole("button", { name: /ZZ Health Customer/ }).first().click();
  s.expect(await visible(page.getByText("The site's firewall refuses our crawler")), "cause title for read.blocked_firewall");
  s.expect(await visible(page.getByRole("button", { name: "Copy message" })), "Copy message button");
  s.expect(await visible(page.getByText(/Sucuri Website Firewall/)), "evidence shows what the block page said");
  await s.shot("detail-customer");

  s.step("detail: can't tell waits on install");
  await list.getByRole("button", { name: /ZZ Health Unsure/ }).first().click();
  s.expect(await visible(page.getByText("We could not read the homepage to check the install")), "install.unreadable title");
  s.expect(await visible(page.getByText(/Waits on Install/)), "Show says it waits on Install");
  await s.shot("detail-cant-tell");

  s.step("causes tab");
  await page.getByRole("button", { name: /^Causes/ }).click();
  s.expect(await visible(page.getByText("show.not_showing")), "causes table lists show.not_showing");
  await s.shot("causes");
  await page.getByText("show.not_showing").first().click();
  s.expect(await visible(page.getByText(/Cause: /)), "picking a cause filters the Sites tab");

  s.step("history tab keeps the old alert list");
  await page.getByRole("button", { name: "Alert history" }).click();
  s.expect(await visible(page.getByRole("button", { name: /^Open \(/ })), "history shows the Open alerts tab");
  await s.shot("history");
}

module.exports = { run };
