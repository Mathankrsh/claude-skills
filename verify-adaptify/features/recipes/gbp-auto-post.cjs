// gbp-auto-post: the agency turns auto-post on per site in the Google
// Business Profile settings modal, each published article shows whether it
// went to Google, and the maps profile card shows the last post time.
// Needs the base seed; runs its own seed. No vendor calls.

const path = require("path");
const { execFileSync } = require("child_process");

const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");
const PY = path.join(WORK, "article-writer-cloud-repo", "venv", "Scripts", "python.exe");
const SEED = path.join(__dirname, "..", "seeds", "gbp-auto-post.py");
const BOT = "zz-verify-gbp-bot";
const SWITCH = "Auto-post new articles to this profile";
const KW = (n) => ({ id: `zz-verify-gbp-kw-${n}`, keyword: n === 1 ? "roof repair cost guide" : "gutter cleaning checklist" });
const articleUrl = (k) => `/seo/article?bot_id=${BOT}&keyword=${encodeURIComponent(k.keyword)}&keyword_id=${k.id}`;

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

async function autoPost() {
  const bot = await this.firestore(`bots/${BOT}`);
  return bot?.gbpConnection?.gbpAutoPost;
}

async function run(s) {
  const readAutoPost = autoPost.bind(s);

  s.step("seed: connected profile, auto-post on, one posted and one failed article");
  console.log(execFileSync(PY, [SEED], { encoding: "utf8", env: { ...process.env, PYTHONWARNINGS: "ignore" } }).trim());
  s.expect((await readAutoPost()) === true, "seeded gbpConnection.gbpAutoPost is true");

  s.step("settings: the auto-post switch shows on a connected profile");
  await s.goto(`/seo/settings?bot_id=${BOT}`);
  const row = s.page.getByRole("heading", { name: "Google Business Profile" });
  s.expect(await visible(row, 90000), "settings page shows the Google Business Profile row");
  await row.first().click();
  const toggle = s.page.getByRole("checkbox", { name: SWITCH });
  s.expect(await visible(s.page.getByText(SWITCH, { exact: true }), 30000), `modal shows '${SWITCH}'`);
  s.expect(await toggle.isChecked(), "switch is on, matching gbpAutoPost true");
  await s.shot("settings-autopost-on");

  s.step("settings: turning the switch off writes gbpAutoPost false");
  await toggle.locator("..").click();
  let off = false;
  for (let i = 0; i < 20 && !off; i++) {
    off = (await readAutoPost()) === false;
    if (!off) await s.page.waitForTimeout(500);
  }
  s.expect(off, "gbpConnection.gbpAutoPost reads back false");
  s.expect(!(await toggle.isChecked()), "switch shows off");
  await s.shot("settings-autopost-off");
  await toggle.locator("..").click();
  let on = false;
  for (let i = 0; i < 20 && !on; i++) {
    on = (await readAutoPost()) === true;
    if (!on) await s.page.waitForTimeout(500);
  }
  s.expect(on, "turning it back on writes gbpAutoPost true");

  s.step("maps: the profile card lists recent posts with their results");
  await s.goto(`/seo/maps?bot_id=${BOT}`);
  s.expect(await visible(s.page.getByText("ZZ Verify Roofing").first(), 90000), "maps page shows the linked profile");
  s.expect(await visible(s.page.getByText(/^Last post /), 15000), "profile card shows 'Last post ...'");
  s.expect(await visible(s.page.getByText("Recent posts", { exact: true }), 30000), "profile card shows 'Recent posts'");
  s.expect(await visible(s.page.getByRole("link", { name: "How Much Does Roof Repair Cost?" }), 15000),
    "posted article is listed by title");
  s.expect(await visible(s.page.getByText("Posted to Google Business Profile", { exact: true }), 15000),
    "posted article shows 'Posted to Google Business Profile'");
  s.expect(await visible(s.page.getByRole("link", { name: "View on Google" }), 15000), "posted article links 'View on Google'");
  const reconnect = "Not posted to Google: reconnect the Business Profile in Settings.";
  s.expect(await visible(s.page.getByText(reconnect, { exact: true }), 15000), `failed article shows '${reconnect}'`);
  await s.page.getByText("Recent posts", { exact: true }).first().scrollIntoViewIfNeeded();
  await s.shot("maps-recent-posts");

  s.step("article page: no GBP card");
  await s.goto(articleUrl(KW(1)));
  s.expect(await visible(s.page.getByText("Share on Social Media").first(), 90000), "article page loaded");
  s.expect((await s.page.getByText("Posted to Google Business Profile", { exact: true }).count()) === 0,
    "article page shows no GBP result card");
}

module.exports = { run };
