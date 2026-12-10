// domain-rating: the agency dashboard always shows the block. A rise starts the y axis at the
// starting value with a green badge; a fall starts it at 0 with a grey badge; a first month shows
// the starting-point card. Seed: seeds/domain-rating.py.

async function visible(locator, timeout = 45000) {
  try { await locator.first().waitFor({ state: "visible", timeout }); return true; } catch (_) { return false; }
}

async function openSite(s, bot) {
  const page = s.page;
  await page.goto(`${new URL(page.url()).origin}/seo/dashboard?bot_id=${bot}`);
  s.expect(await visible(page.getByText("SEO Performance", { exact: true }), 60000), `${bot}: SEO Performance loaded`);
  // Let the bot listener and the grid settle before judging presence.
  await page.waitForTimeout(6000);
  return page.locator("[data-domain-rating-card]");
}

async function run(s) {
  s.step("dr-up: a site that rose 40 to 45 shows the block");
  let card = await openSite(s, "zz-verify-dr-up");
  s.expect(await visible(card, 20000), "block is visible");
  const text = await card.first().innerText();
  s.expect(text.includes("+5"), "badge shows +5");
  s.expect(text.includes("40 at start (Nov 2025)"), "start label shows 40 at Nov 2025");
  await card.first().locator("svg text").first().waitFor({ state: "attached", timeout: 20000 });
  const ticks = (await card.first().locator("svg text").evaluateAll((els) => els.map((el) => el.textContent || ""))).map((t) => t.trim()).filter((t) => /^\d+$/.test(t)).map(Number);
  s.expect(ticks.length > 0 && Math.min(...ticks) === 40, `lowest y tick is 40, not 0 (ticks ${ticks.join(",")})`);
  await card.first().scrollIntoViewIfNeeded();
  await s.shot("dr-up-block");

  s.step("dr-down: a site that fell 45 to 40 shows the block on a 0 axis");
  card = await openSite(s, "zz-verify-dr-down");
  s.expect(await visible(card, 20000), "block is visible");
  const downText = await card.first().innerText();
  s.expect(downText.includes("-5"), "badge shows -5");
  const downBadge = card.first().getByText("-5", { exact: true });
  s.expect((await downBadge.getAttribute("class") || "").includes("bg-gray-100"), "badge is grey");
  await card.first().locator("svg text").first().waitFor({ state: "attached", timeout: 20000 });
  const downTicks = (await card.first().locator("svg text").evaluateAll((els) => els.map((el) => el.textContent || "")))
    .map((t) => t.trim()).filter((t) => /^\d+$/.test(t)).map(Number);
  s.expect(downTicks.length > 0 && Math.min(...downTicks) === 0, `lowest y tick is 0 (ticks ${downTicks.join(",")})`);
  await card.first().scrollIntoViewIfNeeded();
  await s.shot("dr-down-zero-axis");

  s.step("dr-first: a site with one month shows the starting-point card");
  card = await openSite(s, "zz-verify-dr-first");
  s.expect(await visible(card, 20000), "block is visible");
  s.expect((await card.first().innerText()).includes("Your starting point"), "starting-point text shown");
  await card.first().scrollIntoViewIfNeeded();
  await s.shot("dr-first-starting-point");
  for (const bot of ["zz-verify-dr-up", "zz-verify-dr-down", "zz-verify-dr-first"]) {
    const doc = await s.firestore(`bots/${bot}`);
    s.expect(!doc?.runDomainRatingBackfill, `${bot}: no paid backfill was requested`);
  }
}

module.exports = { run };
