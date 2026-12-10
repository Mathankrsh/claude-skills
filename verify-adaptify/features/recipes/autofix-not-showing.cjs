// autofix-not-showing: the customer Technical SEO page tells the truth about
// live fixes. A live fix our last check did not find carries "Not showing
// yet", the banner counts it, and fixes retired because their page moved or
// is gone show plain reasons. Needs the base seed; runs its own seed.

const path = require("path");
const { execFileSync } = require("child_process");

const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");
const PY = path.join(WORK, "article-writer-cloud-repo", "venv", "Scripts", "python.exe");
const SEED = path.join(__dirname, "..", "seeds", "autofix-not-showing.py");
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
  s.step("seed: 2 live fixes, 1 not showing, 2 retired");
  console.log(execFileSync(PY, [SEED], { encoding: "utf8", env: { ...process.env, PYTHONWARNINGS: "ignore" } }).trim());
  const bot = await s.firestore(`bots/${BOT}`);
  s.expect(bot?.siteFixes?.snippetInstalled === true, "seeded site has the script installed");

  s.step("banner counts the fix that is not showing");
  await s.goto(`/seo/technical?bot_id=${BOT}`);
  s.expect(await visible(s.page.getByText("Technical SEO Fixes"), 90000), "Auto-Fix card loaded");
  s.expect(await visible(s.page.getByText("2 fixes active · 1 not showing yet"), 30000),
    "banner reads '2 fixes active · 1 not showing yet'");
  s.expect(await visible(s.page.getByRole("button", { name: "2 fixes retired" }), 15000),
    "banner retired notice reads '2 fixes retired'");
  await s.shot("banner-not-showing");

  s.step("manage fixes: the failing live fix is tagged");
  await s.page.getByRole("button", { name: "Manage fixes" }).first().click();
  s.expect(await visible(s.page.getByText("Live on your site"), 30000), "review modal open on live fixes");
  const group = s.page.getByRole("button", { name: /Titles and metadata.*2 fixes live · 1 not showing yet/ });
  s.expect(await visible(group, 15000), "collapsed group reads '2 fixes live · 1 not showing yet'");
  await s.shot("modal-group-not-showing");
  await group.first().click();
  const tags = s.page.getByText("Not showing yet", { exact: true });
  s.expect(await visible(tags, 15000), "a live fix shows the 'Not showing yet' tag");
  s.expect((await tags.count()) === 1, `exactly one fix is tagged (got ${await tags.count()})`);
  await s.shot("modal-not-showing-tag");

  s.step("retired list gives the page reasons");
  await s.page.getByRole("button", { name: /Retired fixes/ }).first().click();
  s.expect(await visible(s.page.getByText("Fixes we took off your site. Each one says why."), 15000),
    "retired list intro fits every reason");
  await s.page.getByRole("button", { name: /Titles and metadata.*2 fixes retired/ }).first().click();
  s.expect(await visible(s.page.getByText("This page now redirects to another page, so the fix no longer applies."), 15000),
    "page_moved reason shown");
  s.expect(await visible(s.page.getByText("This page no longer exists on your site."), 15000),
    "page_gone reason shown");
  await s.page.getByText("This page no longer exists on your site.").first().scrollIntoViewIfNeeded();
  await s.shot("modal-retired-reasons");
}

module.exports = { run };
