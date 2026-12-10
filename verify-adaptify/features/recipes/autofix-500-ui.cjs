// autofix-500-ui: while background batches read more pages, the Technical SEO
// page says so, and a fix group with 500 rows opens with 50 and a "Show more"
// button. Needs the base seed; runs its own seed.

const path = require("path");
const { execFileSync } = require("child_process");

const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");
const PY = path.join(WORK, "article-writer-cloud-repo", "venv", "Scripts", "python.exe");
const SEED = path.join(__dirname, "..", "seeds", "autofix-500-ui.py");
const BOT = "local-test-bot-001";

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

async function run(s) {
  s.step("seed: 500 pages with a draft title fix, chain running");
  console.log(execFileSync(PY, [SEED], { encoding: "utf8", env: { ...process.env, PYTHONWARNINGS: "ignore" } }).trim());
  const bot = await s.firestore(`bots/${BOT}`);
  s.expect(bot?.siteFixes?.scanMorePages === true, "seeded bot has scanMorePages on");

  s.step("progress line under the Site Audit header");
  const started = Date.now();
  await s.goto(`/seo/technical?bot_id=${BOT}`);
  s.expect(await visible(s.page.getByText("Technical SEO Fixes"), 120000), "Auto-Fix card loaded");
  console.log(`[drive] page with 500 sitePages loaded in ${Date.now() - started} ms`);
  s.expect(await visible(s.page.getByText("Checking more of your pages: 160 read so far."), 30000),
    "progress line reads 'Checking more of your pages: 160 read so far.'");
  await s.shot("progress-line");

  s.step("an open group shows 50 rows and Show more");
  await s.page.getByRole("button", { name: /Review \d+ fixes|Review fixes|Manage fixes/ }).first().click();
  const group = s.page.getByRole("button", { name: /Titles and metadata/ });
  s.expect(await visible(group, 30000), "Titles and metadata group shown");
  await group.first().click();
  const more = s.page.getByRole("button", { name: /Show 100 more \(450 not shown\)/ });
  s.expect(await visible(more, 30000), "button reads 'Show 100 more (450 not shown)'");
  const rows = s.page.getByText("Adaptify suggestion", { exact: true });
  s.expect((await rows.count()) === 50, `50 rows rendered (got ${await rows.count()})`);
  await more.first().scrollIntoViewIfNeeded();
  await s.shot("group-50-rows");

  s.step("Show more adds 100");
  await more.first().click();
  s.expect(await visible(s.page.getByRole("button", { name: /Show 100 more \(350 not shown\)/ }), 15000),
    "button now reads 'Show 100 more (350 not shown)'");
  s.expect((await rows.count()) === 150, `150 rows rendered (got ${await rows.count()})`);
  await s.shot("group-150-rows");

  s.step("the group checkbox still covers every row");
  const groupBox = s.page.getByRole("checkbox", { name: /Include all titles and metadata fixes/ });
  s.expect(await visible(groupBox, 15000), "group checkbox present");
  await groupBox.first().click();
  s.expect(await visible(s.page.getByText(/500 selected|500 fixes/), 15000), "selection counts all 500 fixes");
  await s.shot("group-select-all");
}

module.exports = { run };
