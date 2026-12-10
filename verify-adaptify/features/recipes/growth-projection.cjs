// growth-projection: on a pilot user's new site in agent-led setup, the
// dashboard's top slot shows "Researching your site's search traffic…", then,
// once the site gets its sourceUrl, the growth projection card: the site's own
// past 12 months from DataForSEO and a dotted +75% projection (ready), or the
// dotted projection alone (projection_only).
//
// Seed: seeds/growth-projection.py on a fresh emulator. Sign in as the pilot:
//   DRIVE_EMAIL=mathanbuilds@gmail.com DRIVE_PASSWORD=pilot-local-123
// GP_EXPECT=ready (allow dataforseo, one paid call, about $0.13) or
// GP_EXPECT=projection_only (allow nothing; the blocked call gives api_error).

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const BOT = "demo_site";
const SOURCE_URL = "https://lowrydental.com";
const COMPANY = "Lowry Dental";
const EXPECT = process.env.GP_EXPECT || "ready";
const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");
const PYTHON = path.join(WORK, "article-writer-cloud-repo", "venv", "Scripts", "python.exe");
const FS_PY = path.join(WORK, "dev", "drive", "fs.py");
const OLD_LOADING = "Finding a site like yours";

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

async function hidden(locator, timeout = 10000) {
  try {
    await locator.first().waitFor({ state: "hidden", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

function backendLog() {
  try {
    const raw = fs.readFileSync(path.join(WORK, "dev", "run", "current.json"), "utf8").replace(/^﻿/, "");
    return fs.readFileSync(path.join(JSON.parse(raw).runDir, "backend.log"), "utf8");
  } catch (e) {
    return `(backend.log unreadable: ${e.message})`;
  }
}

function growthLines() {
  return backendLog().split(/\r?\n/).filter((l) => l.includes("[GROWTH_PROJECTION]"));
}

async function waitForBot(s, predicate, timeout) {
  const end = Date.now() + timeout;
  let bot = null;
  while (Date.now() < end) {
    bot = await s.firestore(`bots/${BOT}`);
    if (bot && predicate(bot)) return bot;
    await new Promise((r) => setTimeout(r, 500));
  }
  return bot;
}

async function lineCount(page, selector = ".recharts-line-curve") {
  await page.waitForTimeout(800);
  return page.locator(selector).count();
}

async function run(s) {
  const page = s.page;
  const heading = page.getByRole("heading", { name: /Adaptify can grow .*search traffic by 75% in 12 months/ });
  const sidebarPrompt = page.locator("#product-sidebar-prompt");

  s.step("gp-loading: a new pilot site with no sourceUrl yet shows the loading state");
  const seeded = await s.firestore(`bots/${BOT}`);
  s.expect(seeded && !seeded.sourceUrl && !seeded.growthProjection && !seeded.growthExample,
    "seeded bot has no sourceUrl, growthProjection or growthExample");
  await page.goto(`${new URL(page.url()).origin}/seo/dashboard?bot_id=${BOT}`);
  const loading = page.getByText("Researching your site's search traffic…");
  s.expect(await visible(loading, 60000), "loading copy 'Researching your site's search traffic…' is shown");
  s.expect((await page.getByText(OLD_LOADING).count()) === 0, `no '${OLD_LOADING}' while loading`);
  s.expect((await page.getByRole("button", { name: "Start setup" }).count()) === 0, "setup hero is replaced while loading");
  await s.shot("loading");

  s.step("gp-trigger: the site gets its sourceUrl (site creation's write); the backend claims and writes the card");
  const linesBefore = growthLines().length;
  const t0 = Date.now();
  const out = execFileSync(PYTHON, [FS_PY, "set", `bots/${BOT}`, JSON.stringify({ dontTrigger: false, sourceUrl: SOURCE_URL })], {
    cwd: WORK, encoding: "utf8",
  });
  console.log(`[gp] ${out.trim()} at ${new Date(t0).toISOString()}`);
  const done = await waitForBot(s, (b) => ["ready", "projection_only", "failed"].includes(b.growthProjection?.status), 60000);
  const elapsed = (Date.now() - t0) / 1000;
  const gp = done?.growthProjection || {};
  console.log(`[gp] growthProjection after ${elapsed.toFixed(1)} s:`, JSON.stringify(gp));
  s.expect(gp.status === EXPECT, `growthProjection.status is ${EXPECT} (${gp.status}, reason ${gp.reason})`);
  s.expect(elapsed < 10, `result written ${elapsed.toFixed(1)} s after the sourceUrl write (under 10 s)`);
  s.expect(gp.growthPct === 75, `growthProjection.growthPct is 75 (${gp.growthPct})`);
  s.expect(Boolean(gp.computedAt) && Boolean(gp.requestId), `computedAt and requestId written (${gp.computedAt}, ${gp.requestId})`);
  const projection = Array.isArray(gp.projection) ? gp.projection : [];
  const months = Array.isArray(gp.months) ? gp.months : [];
  s.expect(projection.length > 1, `projection has points (${projection.length})`);
  if (EXPECT === "ready") {
    s.expect(months.length >= 1, `months has history (${months.length}): ${JSON.stringify(months.slice(-3))}`);
    const last = months[months.length - 1] || {};
    const end = projection[projection.length - 1] || {};
    s.expect(projection[0]?.etv === Math.round(last.etv),`projection starts at the latest month's etv (${projection[0]?.etv} vs ${last.etv})`);
    console.log(`[gp] projection: ${JSON.stringify(projection)}`);
    console.log(`[gp] projection end etv ${end.etv}`);
  } else {
    s.expect(gp.reason === "api_error", `reason is api_error (${gp.reason})`);
    s.expect(months.length === 0, `months is empty (${months.length})`);
    s.expect(projection[0]?.etv === 100 && projection[projection.length - 1]?.etv === 175,
      `indexed projection 100 -> 175 (${projection[0]?.etv} -> ${projection[projection.length - 1]?.etv})`);
  }

  s.step(`gp-card: the card shows the ${EXPECT} state`);
  s.expect(await visible(heading, 30000), "card headline is shown");
  const headText = (await heading.first().innerText().catch(() => "")).trim();
  const wantHead = EXPECT === "ready"
    ? `Adaptify can grow ${COMPANY}'s search traffic by 75% in 12 months`
    : "Adaptify can grow search traffic by 75% in 12 months";
  s.expect(headText === wantHead, `headline reads "${wantHead}" (${JSON.stringify(headText)})`);
  s.expect(await visible(page.getByText("Complete the setup to start seeing results.")), "subheading is shown");
  s.expect(await visible(page.getByRole("button", { name: "Continue setup" })), "'Continue setup' button is shown");
  const tipName = EXPECT === "ready"
    ? `Based on the top quarter of sites already on Adaptify, and on ${COMPANY}'s search traffic estimate for the past 12 months.`
    : "Based on the top quarter of sites already on Adaptify.";
  s.expect((await page.getByRole("button", { name: tipName, exact: true }).count()) === 1, `info tooltip says "${tipName}"`);
  s.expect((await loading.count()) === 0, "loading copy is gone");
  s.expect((await page.getByText(OLD_LOADING).count()) === 0, `no '${OLD_LOADING}'`);
  const dashed = await lineCount(page, '.recharts-line-curve[stroke-dasharray="5 5"]');
  const allLines = await lineCount(page);
  const today = await page.locator(".recharts-reference-line").filter({ hasText: "Today" }).count();
  s.expect(dashed === 1, `one dotted projection line (${dashed})`);
  if (EXPECT === "ready") {
    s.expect(allLines === 3, `three lines: visitors, keywords, projection (${allLines})`);
    s.expect(today === 1, `"Today" marker is shown (${today})`);
  } else {
    s.expect(allLines === 1, `only the dotted line (${allLines} lines)`);
    s.expect(today === 0, `no "Today" marker (${today})`);
    s.expect(await visible(page.getByText("Projected visitors", { exact: true }), 5000), "static 'Projected visitors' legend");
    s.expect((await page.getByRole("button", { name: /Estimated visitors per month|Ranking keywords/ }).count()) === 0, "no legend buttons");
  }
  await s.shot(EXPECT.replace("_", "-"));

  if (EXPECT === "ready") {
    s.step("gp-legend: each legend button turns its line off");
    const visitorsBtn = page.getByRole("button", { name: "Estimated visitors per month" });
    const keywordsBtn = page.getByRole("button", { name: "Ranking keywords" });
    s.expect((await visitorsBtn.getAttribute("aria-pressed")) === "true", "visitors legend starts on");
    await visitorsBtn.click();
    const afterVisitors = await lineCount(page);
    s.expect((await visitorsBtn.getAttribute("aria-pressed")) === "false", "visitors legend is off after the click");
    s.expect(afterVisitors === 1, `visitors off hides the past and projected visitors lines (${afterVisitors} left)`);
    await keywordsBtn.click();
    const afterKeywords = await lineCount(page);
    s.expect((await keywordsBtn.getAttribute("aria-pressed")) === "false", "keywords legend is off after the click");
    s.expect(afterKeywords === 0, `keywords off hides the keywords line (${afterKeywords} left)`);
    await s.shot("legend-off");
    await visitorsBtn.click();
    await keywordsBtn.click();
    s.expect((await lineCount(page)) === 3, "both legends back on restores three lines");
  }

  s.step("gp-continue: Continue setup opens the setup chat");
  const hide = page.getByRole("button", { name: "Hide sidebar" });
  if (await visible(sidebarPrompt, 10000)) {
    if (await visible(hide, 5000)) {
      await hide.first().click();
      s.expect(await hidden(sidebarPrompt), "setup chat closed before the click (Hide sidebar)");
    } else {
      console.log("[gp] sidebar open and no 'Hide sidebar' button; the open check below is weaker");
    }
  }
  await page.getByRole("button", { name: "Continue setup" }).first().click();
  s.expect(await visible(sidebarPrompt, 20000), "Continue setup opens the setup chat sidebar");
  await page.waitForTimeout(2000);
  await s.shot("continue-setup");

  s.step("gp-logs: one claim and one result in backend.log");
  await page.waitForTimeout(1000);
  const lines = growthLines().slice(linesBefore).filter((l) => l.includes(`bot=${BOT}`) || /dataforseo/.test(l));
  console.log("[gp] backend lines:\n" + lines.join("\n"));
  const claimed = lines.filter((l) => /\] claimed bot=/.test(l));
  const results = lines.filter((l) => /\] result bot=/.test(l));
  s.expect(claimed.length === 1, `exactly one claimed line (${claimed.length})`);
  s.expect(results.length === 1, `exactly one result line (${results.length}): ${results.join(" | ")}`);
  s.expect(results.every((l) => l.includes(`status=${EXPECT}`)), `result line has status=${EXPECT}`);
  if (EXPECT === "ready") {
    const calls = lines.filter((l) => /\] dataforseo domain=lowrydental\.com/.test(l));
    s.expect(calls.length === 1, `one DataForSEO call logged (${calls.length}): ${calls.join(" | ")}`);
  }
  const final = await s.firestore(`bots/${BOT}`);
  s.expect(final?.growthProjection?.requestId === gp.requestId, "growthProjection unchanged after the drive (no second run)");
}

module.exports = { run };
