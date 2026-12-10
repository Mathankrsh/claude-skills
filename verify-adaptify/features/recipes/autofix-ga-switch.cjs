// autofix-ga-switch: with the GA switch on, an account with no beta flag sees
// Auto-Fix on the Technical SEO page, and opening the page requests the site's
// first scan once. Needs the base seed; runs seeds/autofix-ga-switch.py itself.

const path = require("path");
const { execFileSync } = require("child_process");

const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");
const PY = path.join(WORK, "article-writer-cloud-repo", "venv", "Scripts", "python.exe");
const SEED = path.join(__dirname, "..", "seeds", "autofix-ga-switch.py");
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
  s.step("seed: owner without beta, finished audit, no scan");
  const out = execFileSync(PY, [SEED], { encoding: "utf8", env: { ...process.env, PYTHONWARNINGS: "ignore" } });
  console.log(out.trim());
  const uid = out.trim().split(/\r?\n/).pop().trim();
  const user = await s.firestore(`users/${uid}`);
  s.expect(user && !user.siteAutofixBeta, "test user has no siteAutofixBeta flag");
  let bot = await s.firestore(`bots/${BOT}`);
  s.expect(bot?.proposalSiteAudit?.status === "done", "bot has a finished audit");
  s.expect(!bot?.siteFixes, "bot has no siteFixes yet");

  s.step("open the Technical SEO page");
  await s.goto(`/seo/technical?bot_id=${BOT}`);
  s.expect(await visible(s.page.getByText("Site Audit"), 90000), "Technical SEO page loaded");
  // The card hides until the site has a fix, for beta accounts too.
  s.expect((await s.page.getByText("Technical SEO Fixes").count()) === 0, "no card before the first scan has fixes");
  await s.shot("technical-page-non-beta");

  s.step("page open requested the first scan, once");
  let status = null;
  for (let i = 0; i < 20 && status !== "starting"; i += 1) {
    await s.page.waitForTimeout(1000);
    bot = await s.firestore(`bots/${BOT}`);
    status = bot?.siteFixes?.scanStatus || null;
  }
  s.expect(status === "starting", `siteFixes.scanStatus is starting after page open (got ${status})`);
  await s.shot("after-page-open");

  s.step("first scan finished with one draft: the card shows");
  console.log(execFileSync(PY, [SEED, "draft"], { encoding: "utf8", env: { ...process.env, PYTHONWARNINGS: "ignore" } }).trim());
  await s.goto(`/seo/technical?bot_id=${BOT}`);
  s.expect(await visible(s.page.getByText("Technical SEO Fixes"), 90000), "Auto-Fix card is shown to a non-beta account");
  s.expect(await visible(s.page.getByText("1 fix is available"), 30000), "card says 1 fix is available");
  await s.page.waitForTimeout(3000);
  bot = await s.firestore(`bots/${BOT}`);
  s.expect(bot?.siteFixes?.scanStatus === "done", "reopening the page started no second scan");
  await s.shot("card-with-draft");
}

module.exports = { run };
