// local-ai-answers: "AI answers for {keyword}" above Customers from Google on
// the Local SEO Rankings tab. Done table (cells, Also mentioned, Write for,
// Article planned, Checked date, newest check wins), running and failed
// states, Write for opens the article modal in prompt mode with the town's
// question (never submitted), layout at 1440 / 1280 / 375 px, hover and
// keyboard focus on Write for. Last, the first-check request: with the
// failed check gone, the page writes bots/{id}.localAiAnswersRequest once.
// Needs the base seed; runs its own seed first.
//
// GET /gbp/insights is answered here (the backend would call Google).

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");
const PY = path.join(WORK, "article-writer-cloud-repo", "venv", "Scripts", "python.exe");
const SEED = path.join(__dirname, "..", "seeds", "local-ai-answers.py");
const FS = path.join(WORK, "dev", "drive", "fs.py");
const BOT = "zz-verify-ai-answers-bot";
const EMULATOR = "http://127.0.0.1:8080/v1/projects/ai-templates/databases/(default)/documents";
const DAY = 24 * 60 * 60 * 1000;
const OUT = (() => {
  const i = process.argv.indexOf("--out");
  return i > -1 ? path.resolve(process.argv[i + 1]) : null;
})();

const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const DAILY = Array.from({ length: 180 }, (_, i) => {
  const ms = Date.now() - (180 - i) * DAY;
  return { date: iso(ms), search: 10, maps: 8, calls: i % 3, websiteClicks: 2 + (i % 2), directions: i % 4 === 0 ? 1 : 0 };
});
const INSIGHTS = {
  locationName: "locations/harmony",
  fetchedAt: new Date().toISOString(),
  current: { views: 61, viewsSearch: 33, viewsMaps: 28, calls: 9, websiteClicks: 14, directions: 5 },
  previous: { views: 63, viewsSearch: 25, viewsMaps: 38, calls: 7, websiteClicks: 11, directions: 4 },
  daily: DAILY,
  searchTerms: [{ term: "electrician parker", value: 25 }],
  health: { score: 80, photoCount: 3, descriptionChars: 200, items: [] },
  reviews: { average: 4.8, total: 12, unanswered: 0, latest: [] },
};

function seed() {
  console.log(execFileSync(PY, [SEED], { encoding: "utf8", env: { ...process.env, PYTHONWARNINGS: "ignore" } }).trim());
}

function fsSet(docPath, fields) {
  execFileSync(PY, [FS, "set", docPath, JSON.stringify(fields)], { encoding: "utf8", env: { ...process.env, PYTHONWARNINGS: "ignore" } });
}

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

async function gone(locator, timeout = 15000) {
  try {
    await locator.first().waitFor({ state: "detached", timeout });
    return true;
  } catch (_) {
    return (await locator.count()) === 0;
  }
}

const dayMonth = (ms) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" });

// The section: the block that holds the "AI answers for ..." heading.
function section(page, keyword) {
  const heading = page.getByRole("heading", { name: `AI answers for "${keyword}"`, exact: true });
  return { heading, box: heading.locator("xpath=..") };
}

async function sectionShot(s, locator, name) {
  await locator.scrollIntoViewIfNeeded();
  await s.page.waitForTimeout(200);
  await s.shot(name);
  if (OUT) await locator.screenshot({ path: path.join(OUT, `section-${name}.png`) });
}

// Header columns against the first row's cells: same left edge per column.
async function columnAlignment(table) {
  return table.evaluate((el) => {
    const rows = [...el.querySelectorAll(':scope > [role="row"]')];
    const head = [...rows[0].children].map((c) => Math.round(c.getBoundingClientRect().left));
    const body = rows.slice(1).map((r) => [...r.children].map((c) => Math.round(c.getBoundingClientRect().left)));
    const headVisible = getComputedStyle(rows[0]).display !== "none";
    const worst = body.reduce((m, r) => Math.max(m, ...r.slice(0, 3).map((x, i) => Math.abs(x - head[i]))), 0);
    return { headVisible, head, worst };
  });
}

// Spans cut off by `truncate`, and anything wider than the section.
async function overflow(box) {
  return box.evaluate((el) => {
    const cut = [...el.querySelectorAll("span.truncate")].filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.textContent);
    const right = el.getBoundingClientRect().right;
    const wide = [...el.querySelectorAll("*")].filter((n) => n.getBoundingClientRect().right > right + 1).map((n) => n.textContent.slice(0, 40));
    return { cut, wide };
  });
}

async function rowText(table, town) {
  const row = table.getByRole("row").filter({ has: table.page().getByText(town, { exact: true }) });
  return (await row.first().innerText()).replace(/\s+/g, " ").trim();
}

async function run(s) {
  s.step("seed: Harmony Electric, 3 keywords with scans, AI answer checks");
  seed();
  await s.page.route("**/gbp/insights**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ insights: INSIGHTS, drafts: {} }) }),
  );
  const check = await s.firestore(`bots/${BOT}/localAiAnswers/zz-ai-electrician-new`);
  const checkedLabel = dayMonth(Date.parse(check.checkedAt));

  // ---- Done table -----------------------------------------------------------
  s.step('rankings: open Local SEO, keyword "electrician"');
  await s.goto(`/seo/maps?bot_id=${BOT}&tab=rankings`);
  const pill = s.page.getByRole("button", { name: /^"electrician"/ });
  s.expect(await visible(pill, 90000), "Rankings card loaded: electrician pill shows");
  s.expect((await pill.getAttribute("aria-pressed")) === "true", "electrician is the selected keyword");
  s.expect(await visible(s.page.getByRole("heading", { name: "Customers from Google" }), 60000), "Customers from Google shows");

  const A = section(s.page, "electrician");
  s.expect(await visible(A.heading, 30000), 'heading AI answers for "electrician" shows');
  const order = await s.page.evaluate(() => {
    const hs = [...document.querySelectorAll("h2")].map((h) => h.textContent);
    return { customers: hs.indexOf("Customers from Google"), ai: hs.findIndex((t) => t.startsWith("AI answers for")) };
  });
  s.expect(order.ai > -1 && order.customers === order.ai + 1, `AI answers comes right before Customers from Google, under the keyword's map (${JSON.stringify(order)})`);
  const inCard = await A.heading.evaluate((h) => {
    const panel = document.getElementById("local-seo-panel-rankings");
    const customers = [...document.querySelectorAll("h2")].find((x) => x.textContent === "Customers from Google");
    return Boolean(panel && panel.contains(h)) && h.parentElement.parentElement === customers?.parentElement?.parentElement;
  });
  s.expect(inCard, "AI answers sits in the same Rankings card as Customers from Google");

  const table = s.page.getByRole("table", { name: 'AI answers for "electrician" by city' });
  s.expect(await visible(table), "city table shows");
  s.expect((await table.getByRole("columnheader").allInnerTexts()).slice(0, 3).join("|") === "City|ChatGPT|Gemini", "columns City | ChatGPT | Gemini");
  const parker = await rowText(table, "Parker");
  const castle = await rowText(table, "Castle Rock");
  const centennial = await rowText(table, "Centennial");
  s.expect(/^Parker Mentioned Mentioned$/.test(parker), `Parker: Mentioned, Mentioned, no button (${parker})`);
  s.expect(/^Castle Rock Also mentioned: Stone Electric, AJC Electric Not mentioned Mentioned 1 of 2 Write article$/.test(castle),
    `Castle Rock: Not mentioned, Mentioned 1 of 2, Also mentioned Stone then AJC, Write article button (${castle})`);
  s.expect(/^Centennial Also mentioned: Mr\. Electric of Parker, AJC Electric Mentioned 1 of 2 Not checked Article planned$/.test(centennial),
    `Centennial: Mentioned 1 of 2, Not checked, Article planned from the rebuilt question (${centennial})`);
  const dots = await table.evaluate((el) =>
    [...el.querySelectorAll('span[aria-hidden="true"].rounded-full')].map((dot) => getComputedStyle(dot).backgroundColor));
  const [green, orange, mapRed] = ["rgb(0, 153, 0)", "rgb(255, 152, 0)", "rgb(229, 57, 53)"];
  s.expect(JSON.stringify(dots) === JSON.stringify([green, green, mapRed, orange, orange]),
    `map colours: green Mentioned, orange 1 of 2, red Not mentioned, none on Not checked (${JSON.stringify(dots)})`);
  s.expect(!castle.includes("Harmony Electric"), "own name never in Also mentioned");
  s.expect((await table.getByText("Error Only Co").count()) === 0, "a name from an error answer is left out");
  s.expect((await table.getByText("Old Rival Electric").count()) === 0, "the older check does not show (newest finished check by startedAt wins)");
  const write = A.box.getByRole("button", { name: "Write an article for Castle Rock" });
  s.expect(await visible(write), "Write article button shows on Castle Rock, named for Castle Rock");
  s.expect((await A.box.getByRole("button", { name: /^Write an article for/ }).count()) === 1, "only one Write article button (Parker mentioned, Centennial planned)");
  s.expect(await visible(A.box.getByText("Article planned", { exact: true })), "Article planned shows on Centennial");
  s.expect(await visible(A.box.getByText(`Checked ${checkedLabel} · Checking again now`, { exact: true })),
    `a newer running re-check keeps the table, and the footer reads Checked ${checkedLabel} · Checking again now`);

  // ---- Layout 1440 ------------------------------------------------------------
  s.step("layout at 1440 px");
  let align = await columnAlignment(table);
  s.expect(align.headVisible && align.worst <= 2, `1440: header columns line up with the cells (${JSON.stringify(align)})`);
  let of = await overflow(A.box);
  s.expect(of.wide.length === 0, `1440: nothing wider than the section (${JSON.stringify(of.wide)})`);
  s.step(`1440 truncated Also mentioned lines: ${JSON.stringify(of.cut)}`);
  s.expect((await s.page.evaluate(() => document.documentElement.scrollWidth)) <= 1440, "1440: no horizontal page scroll");
  const wrapped = await table.evaluate((el) =>
    [...el.querySelectorAll('[role="cell"] > span.inline-flex:last-child')].filter((cell) => cell.getClientRects().length > 1 || cell.getBoundingClientRect().height > 30).map((cell) => cell.textContent));
  s.expect(wrapped.length === 0, `1440: every result stays on one line (${JSON.stringify(wrapped)})`);
  await sectionShot(s, A.box, "done-1440");

  s.step("hover and keyboard focus on Write for Castle Rock");
  const restBg = await write.evaluate((b) => getComputedStyle(b).backgroundColor);
  const restBox = await write.boundingBox();
  await write.hover();
  await s.page.waitForTimeout(200);
  const hoverBg = await write.evaluate((b) => getComputedStyle(b).backgroundColor);
  const hoverBox = await write.boundingBox();
  s.expect(hoverBg !== restBg, `hover shades the button (${restBg} -> ${hoverBg})`);
  s.expect(JSON.stringify(restBox) === JSON.stringify(hoverBox), "hover moves nothing");
  await sectionShot(s, A.box, "write-for-hover");
  await s.page.mouse.move(0, 0);
  await write.focus();
  await s.page.keyboard.press("Shift+Tab");
  await s.page.keyboard.press("Tab");
  const focus = await s.page.evaluate(() => {
    const el = document.activeElement;
    const cs = getComputedStyle(el);
    return { text: el.textContent, label: el.getAttribute("aria-label"), visible: el.matches(":focus-visible"), outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`, shadow: cs.boxShadow };
  });
  s.expect(focus.text === "Write article" && focus.label === "Write an article for Castle Rock" && focus.visible, `Tab reaches Write article for Castle Rock with keyboard focus (${JSON.stringify(focus)})`);
  s.step(`focus style on Write for: ${JSON.stringify(focus)}`);
  await sectionShot(s, A.box, "write-for-focus");

  // ---- Modal ------------------------------------------------------------------
  s.step("Write for Castle Rock opens the article modal on the question");
  await s.page.keyboard.press("Enter");
  const dialog = s.page.getByRole("dialog");
  s.expect(await visible(dialog, 15000), "article modal opens");
  s.expect(await visible(dialog.getByText("What users ask AI assistants.", { exact: true })), "modal is in prompt mode");
  const prompt = "Who is the best electrician in Castle Rock, CO?";
  const values = await dialog.locator('input[type="text"]').evaluateAll((els) => els.map((e) => e.value));
  s.expect(values.includes(prompt), `prompt input holds "${prompt}" (${JSON.stringify(values)})`);
  await s.page.waitForTimeout(500);
  await s.shot("modal-prompt-mode");
  await s.page.keyboard.press("Escape");
  s.expect(await gone(dialog), "Escape closes the modal without creating anything");
  const kws = await fetch(`${EMULATOR}/bots/${BOT}/keywords?pageSize=50`, { headers: { Authorization: "Bearer owner" } }).then((r) => r.json());
  s.expect((kws.documents || []).length === 1, `no keyword was created (${(kws.documents || []).length} keyword docs)`);

  // ---- Layout 1280 and 375 -------------------------------------------------------
  s.step("layout at 1280 px");
  await s.page.setViewportSize({ width: 1280, height: 900 });
  await s.page.waitForTimeout(400);
  align = await columnAlignment(table);
  s.expect(align.headVisible && align.worst <= 2, `1280: header columns line up with the cells (${JSON.stringify(align)})`);
  of = await overflow(A.box);
  s.expect(of.wide.length === 0, `1280: nothing wider than the section (${JSON.stringify(of.wide)})`);
  s.step(`1280 truncated Also mentioned lines: ${JSON.stringify(of.cut)}`);
  const header = await s.page.evaluate(() => {
    const tabs = [...document.querySelectorAll('[role="tab"]')].map((t) => Math.round(t.getBoundingClientRect().top));
    return { tabRows: new Set(tabs).size };
  });
  s.expect(header.tabRows === 1, `1280: the tabs stay on one row (${JSON.stringify(header)})`);
  await sectionShot(s, A.box, "done-1280");

  s.step("layout at 375 px");
  await s.page.setViewportSize({ width: 375, height: 812 });
  await s.page.waitForTimeout(400);
  s.expect(await visible(A.heading), "375: heading shows");
  const width = await s.page.evaluate(() => document.documentElement.scrollWidth);
  s.expect(width <= 376, `375: no horizontal page scroll (scrollWidth ${width})`);
  align = await columnAlignment(table);
  s.expect(!align.headVisible, "375: column header row is hidden, each cell carries its AI label");
  const mobileCastle = await rowText(table, "Castle Rock");
  s.expect(/ChatGPT Not mentioned Gemini Mentioned 1 of 2 Write article/.test(mobileCastle), `375: Castle Rock reads label then result (${mobileCastle})`);
  of = await overflow(A.box);
  s.expect(of.wide.length === 0, `375: nothing wider than the section (${JSON.stringify(of.wide)})`);
  s.step(`375 truncated Also mentioned lines: ${JSON.stringify(of.cut)}`);
  await sectionShot(s, A.box, "done-375");
  await s.page.setViewportSize({ width: 1440, height: 900 });
  await s.page.waitForTimeout(400);

  // ---- Running and failed ----------------------------------------------------------
  s.step('switch to "emergency electrician": running');
  await s.page.getByRole("button", { name: /^"emergency electrician"/ }).click();
  const B = section(s.page, "emergency electrician");
  s.expect(await visible(B.heading, 15000), 'heading AI answers for "emergency electrician" shows');
  s.expect(await visible(B.box.getByText("Checking AI answers in 3 cities", { exact: true })), "running line: Checking AI answers in 3 cities");
  s.expect((await s.page.getByRole("table", { name: /^AI answers for/ }).count()) === 0, "no table while running");
  await sectionShot(s, B.box, "running");

  s.step('switch to "panel upgrade": failed');
  // Let /train_bot run for this bot, so the bridge forwards the request write
  // to the real handler (vendors stay blocked by the egress gate).
  fsSet(`bots/${BOT}`, { dontTrigger: false });
  await s.page.waitForTimeout(3000);
  const before = await s.firestore(`bots/${BOT}`);
  s.expect(!before.localAiAnswersRequest, "no request on the bot before");
  await s.page.getByRole("button", { name: /^"panel upgrade"/ }).click();
  const C = section(s.page, "panel upgrade");
  s.expect(await visible(C.heading, 15000), 'heading AI answers for "panel upgrade" shows');
  const failedLine = C.box.getByText("The AI check did not finish. Open this page again in an hour to retry.", { exact: true });
  s.expect(await visible(failedLine), "failed line shows");
  const red = await failedLine.evaluate((p) => getComputedStyle(p).color);
  s.expect(red === "rgb(185, 28, 28)", `failed line is red (${red})`);
  await sectionShot(s, C.box, "failed");

  // ---- Request after a failed check ----------------------------------------------
  // The seeded failed check started a day ago, so the page asks again once.
  s.step("request: the page asks once for a keyword whose check failed over an hour ago");
  let request = null;
  for (let i = 0; i < 20 && !request; i += 1) {
    await s.page.waitForTimeout(500);
    request = (await s.firestore(`bots/${BOT}`)).localAiAnswersRequest;
  }
  s.expect(JSON.stringify(request?.keywords) === JSON.stringify(["panel upgrade"]) && typeof request?.requestedAt === "string",
    `bots/${BOT}.localAiAnswersRequest written (${JSON.stringify(request)})`);
  const firstAt = request?.requestedAt;
  await s.page.waitForTimeout(4000);
  const after = (await s.firestore(`bots/${BOT}`)).localAiAnswersRequest;
  s.expect(after?.requestedAt === firstAt, `written once, not again on the next snapshot (${after?.requestedAt})`);
  await s.shot("after-request");
  // Give the backend time to log [LOCAL_AI], then stop triggers for this bot again.
  await s.page.waitForTimeout(15000);
  fsSet(`bots/${BOT}`, { dontTrigger: true });
  if (OUT) fs.writeFileSync(path.join(OUT, "request.json"), JSON.stringify({ request: after }, null, 2));

  // ---- Client portal -------------------------------------------------------------
  s.step("client portal: the Rankings view shows finished results only, with no actions");
  await s.page.setViewportSize({ width: 1440, height: 900 });
  await s.goto(`/seo-performance?bot_id=${BOT}&section=local-seo`);
  const P = section(s.page, "electrician");
  s.expect(await visible(P.heading, 90000), 'portal: heading AI answers for "electrician" shows');
  const ptable = s.page.getByRole("table", { name: /^AI answers for "electrician"/ });
  const pcastle = await rowText(ptable, "Castle Rock");
  s.expect(/^Castle Rock Also mentioned: Stone Electric, AJC Electric Not mentioned Mentioned 1 of 2$/.test(pcastle),
    `portal: Castle Rock reads its results with no Write for (${pcastle})`);
  const pcentennial = await rowText(ptable, "Centennial");
  s.expect(!/Article planned/.test(pcentennial), `portal: no Article planned (${pcentennial})`);
  s.expect((await P.box.getByRole("button").count()) === 0, "portal: no button in the section");
  s.expect((await ptable.getByRole("columnheader").count()) === 3, "portal: three columns, City, ChatGPT and Gemini");
  s.expect(await visible(P.box.getByText(`Checked ${checkedLabel}`, { exact: true })), `portal: footer reads Checked ${checkedLabel}, with no re-check note`);
  const pwrapped = await ptable.evaluate((el) =>
    [...el.querySelectorAll('[role="cell"] > span.inline-flex:last-child')].filter((cell) => cell.getBoundingClientRect().height > 30).map((cell) => cell.textContent));
  s.expect(pwrapped.length === 0, `portal 1440: every result stays on one line (${JSON.stringify(pwrapped)})`);
  align = await columnAlignment(ptable);
  s.expect(align.headVisible && align.worst <= 2, `portal 1440: header columns line up with the cells (${JSON.stringify(align)})`);
  await sectionShot(s, P.box, "portal-1440");
  const requestBefore = (await s.firestore(`bots/${BOT}`)).localAiAnswersRequest;

  s.step('portal: "panel upgrade" has only a failed check, so the client sees no AI answers');
  await s.page.getByRole("button", { name: /^"panel upgrade"/ }).click();
  await s.page.waitForTimeout(3000);
  s.expect(!(await visible(section(s.page, "panel upgrade").heading, 2000)), "portal: no section for a failed check");
  s.expect(!(await visible(s.page.getByText("The AI check did not finish", { exact: false }), 1000)), "portal: no failed line");
  s.step('portal: "emergency electrician" is still running, so the client sees nothing');
  await s.page.getByRole("button", { name: /^"emergency electrician"/ }).click();
  await s.page.waitForTimeout(3000);
  s.expect(!(await visible(s.page.getByText("Checking AI answers", { exact: false }), 1000)), "portal: no running line");
  const requestAfter = (await s.firestore(`bots/${BOT}`)).localAiAnswersRequest;
  s.expect(JSON.stringify(requestAfter) === JSON.stringify(requestBefore), "portal: the page wrote no request");

  s.step("portal at 375 px");
  await s.page.getByRole("button", { name: /^"electrician"/ }).click();
  await s.page.setViewportSize({ width: 375, height: 812 });
  s.expect(await visible(P.heading, 90000), "portal 375: heading shows");
  s.expect((await s.page.evaluate(() => document.documentElement.scrollWidth)) <= 375, "portal 375: no horizontal page scroll");
  await sectionShot(s, P.box, "portal-375");
}

module.exports = { run };
