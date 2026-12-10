// domain-rating-portal: the client portal shows Domain Rating only after the agency turns on the
// client switch (off by default), and then shows the same block as the agency, falling trends
// included. The switch is always offered. Seed: seeds/domain-rating.py.

async function visible(locator, timeout = 45000) {
  try { await locator.first().waitFor({ state: "visible", timeout }); return true; } catch (_) { return false; }
}

async function portal(s, bot) {
  const page = s.page;
  await page.goto(`${new URL(page.url()).origin}/seo-performance?bot_id=${bot}&section=overview`);
  s.expect(await visible(page.getByText("SEO Performance", { exact: true }), 60000), `${bot}: portal SEO Performance loaded`);
  await page.waitForTimeout(6000);
  return page.locator("[data-domain-rating-card]");
}

async function settings(s, bot) {
  const page = s.page;
  await page.goto(`${new URL(page.url()).origin}/seo/settings/reporting?bot_id=${bot}`);
  // The switches are screen-reader-only inputs, so wait for them to exist rather than be visible.
  const loaded = await page.getByLabel("Show SEO Performance").first().waitFor({ state: "attached", timeout: 60000 })
    .then(() => true, () => false);
  s.expect(loaded, `${bot}: reporting settings loaded`);
  await page.waitForTimeout(4000);
  return page.getByLabel("Show Domain Rating trend");
}

async function run(s) {
  s.step("portal-default: rising site with no setting shows nothing to the client");
  let card = await portal(s, "zz-verify-dr-up-default");
  s.expect((await card.count()) === 0, "no block in the portal");

  s.step("portal-up: rising site with the switch on shows the block");
  card = await portal(s, "zz-verify-dr-up");
  s.expect(await visible(card, 20000), "block is visible in the portal");
  await card.first().scrollIntoViewIfNeeded();
  await s.shot("portal-up-shown");

  s.step("portal-down: falling site with the switch on shows the block on a 0 axis");
  card = await portal(s, "zz-verify-dr-down");
  s.expect(await visible(card, 20000), "block is visible in the portal");
  s.expect((await card.first().innerText()).includes("-5"), "badge shows -5");
  await card.first().scrollIntoViewIfNeeded();
  await s.shot("portal-down-shown");

  s.step("settings-default: switch is shown and off by default");
  let toggle = await settings(s, "zz-verify-dr-up-default");
  s.expect((await toggle.count()) === 1, "Domain Rating switch is shown");
  s.expect(!(await toggle.first().isChecked()), "switch is off by default");
  await s.page.getByText("Show/Hide Sections", { exact: true }).first().scrollIntoViewIfNeeded().catch(() => {});
  await s.shot("settings-default-switch-off");

  s.step("settings-down: switch is shown for a falling site too, and on as the agency set it");
  toggle = await settings(s, "zz-verify-dr-down");
  s.expect((await toggle.count()) === 1 && (await toggle.first().isChecked()), "switch is shown and on");

  for (const bot of ["zz-verify-dr-up-default", "zz-verify-dr-first"]) {
    const doc = await s.firestore(`bots/${bot}`);
    s.expect(doc?.reportParams?.menuParams?.domainRating === undefined, `${bot}: opening pages wrote no switch value`);
  }
}

module.exports = { run };
