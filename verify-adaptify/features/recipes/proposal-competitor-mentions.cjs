// proposal-competitor-mentions: the proposal competitor chart shows measured AI mentions.
// Needs the base seed plus seeds/proposal-competitor-mentions.py.

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

async function openChart(s, botId) {
  const page = s.page;
  await s.goto(`/seo-proposal?bot_id=${botId}`);
  const title = page.getByText("AI Mentions vs. Organic Traffic", { exact: true });
  s.expect(await visible(title, 60000), `${botId}: chart title is visible`);
  s.expect(await visible(page.getByText("Smith Roofing & Exteriors").last()), `${botId}: client row is visible`);
  s.expect(await visible(page.getByText("Fort Atkinson Roofing Co.")), `${botId}: audit competitor row is visible`);
  await title.first().scrollIntoViewIfNeeded();
  return page;
}

async function run(s) {
  s.step("measured: report exists, counts come from it");
  let page = await openChart(s, "zz-proposal-measured");
  s.expect(await visible(page.getByText("42 of 44")), "client shows 42 of 44");
  s.expect(await visible(page.getByText("24 of 44")), "Ready Roofing shows 24 of 44");
  s.expect(await visible(page.getByText("11 of 44")), "Riedl & Son shows 11 of 44");
  s.expect(await visible(page.getByTitle("Not among the top AI-named competitors")), "Fort Atkinson shows a dash");
  s.expect(await visible(page.getByText("4.2K")), "Fort Atkinson traffic still 4.2K");
  s.expect((await page.getByText(/^5$/).count()) === 0, "no guessed 5 anywhere");
  await s.shot("measured");

  s.step("measuring: no report, analysis running");
  page = await openChart(s, "zz-proposal-measuring");
  s.expect(await visible(page.getByText("Measuring AI mentions. This usually takes a few minutes.")), "measuring status pill is visible");
  s.expect((await page.getByText(/ of 44$/).count()) === 0, "no counts shown while measuring");
  s.expect((await page.locator(".animate-pulse").count()) >= 4, "every AI bar pulses while measuring");
  await s.shot("measuring");

  s.step("unavailable: no report, analysis failed");
  page = await openChart(s, "zz-proposal-unavailable");
  s.expect(await visible(page.getByText("AI mention data not available yet.")), "unavailable note is visible");
  s.expect(await visible(page.getByTitle("AI mention data not available yet")), "rows show a dash");
  await s.shot("unavailable");
}

module.exports = { run };
