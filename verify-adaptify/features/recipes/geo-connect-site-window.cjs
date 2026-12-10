// geo-connect-site-window: the GEO page "Connect your site" window for Duda and manual sites.
// Needs the base seed. Sets each state with seeds/geo-connect-site-window.py before opening the page.

const path = require("path");
const { execFileSync } = require("child_process");

const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");
const PY = path.join(WORK, "article-writer-cloud-repo", "venv", "Scripts", "python.exe");
const SEED = path.join(__dirname, "..", "seeds", "geo-connect-site-window.py");
const BOT = "local-test-bot-001";
const AUTO_TEXT = "We added this tag to your site for you. Nothing to paste.";
const PASTE_TEXT = "Not installed yet";

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

async function openWindow(s, state) {
  const out = execFileSync(PY, [SEED, state], { encoding: "utf8", env: { ...process.env, PYTHONWARNINGS: "ignore" } });
  console.log(out.trim());
  const doc = await s.firestore(`bots/${BOT}`);
  s.expect(doc && String(doc.searchConsoleVerificationTagsHtml || "").includes("TESTCODE123"), `${state}: bot has the Bing tag in Firestore`);
  await s.goto(`/seo/geo-performance?bot_id=${BOT}&openSnippet=1`);
  const dialog = s.page.getByRole("dialog", { name: "Connect your site" });
  s.expect(await visible(dialog, 90000), `${state}: "Connect your site" window is open`);
  // Let the window settle before asserting what is absent.
  await s.page.waitForTimeout(3000);
  return { dialog, doc };
}

async function run(s) {
  s.step("duda-pending: Duda site, tag never added automatically");
  let { dialog, doc } = await openWindow(s, "duda-pending");
  s.expect(doc.publishParams?.platform === "duda" && !doc.bingMetaTagAutoInjected, "duda-pending: Firestore has duda and no inject flag");
  s.expect(await visible(dialog.getByText(PASTE_TEXT)), "duda-pending: tag line says Not installed yet");
  s.expect(await visible(dialog.getByRole("heading", { name: "Instructions for Duda" })), "duda-pending: Duda paste steps are shown");
  s.expect(await visible(dialog.getByText(/TESTCODE123/)), "duda-pending: the tag is shown to copy");
  s.expect(await visible(dialog.getByRole("button", { name: "Check installation" })), "duda-pending: Check installation is shown");
  s.expect((await dialog.getByText(AUTO_TEXT).count()) === 0, "duda-pending: no 'added for you' line");
  await s.shot("duda-pending");

  s.step("duda-auto: Duda site, tag added automatically");
  ({ dialog, doc } = await openWindow(s, "duda-auto"));
  s.expect(doc.bingMetaTagAutoInjected === true, "duda-auto: Firestore has bingMetaTagAutoInjected true");
  s.expect(await visible(dialog.getByText(AUTO_TEXT)), "duda-auto: 'added for you' line is shown");
  s.expect(await visible(dialog.getByText("Your installed verification tag")), "duda-auto: installed-tag copy view is shown");
  s.expect(await visible(dialog.getByText(/TESTCODE123/)), "duda-auto: the tag is shown in the copy view");
  s.expect((await dialog.getByText(PASTE_TEXT).count()) === 0, "duda-auto: no Not installed yet line");
  s.expect((await dialog.getByRole("button", { name: "Check installation" }).count()) === 0, "duda-auto: no Check installation action");
  await s.shot("duda-auto");

  s.step("manual: Webflow site, tag not confirmed (control)");
  ({ dialog, doc } = await openWindow(s, "manual"));
  s.expect(doc.publishParams?.platform === "webflow", "manual: Firestore has webflow");
  s.expect(await visible(dialog.getByText(PASTE_TEXT)), "manual: tag line says Not installed yet");
  s.expect(await visible(dialog.getByRole("heading", { name: "Instructions for Webflow" })), "manual: Webflow paste steps are shown");
  s.expect(await visible(dialog.getByRole("button", { name: "Check installation" })), "manual: Check installation is shown");
  s.expect(await visible(dialog.getByText(/TESTCODE123/)), "manual: the tag is shown to copy");
  s.expect((await dialog.getByText(AUTO_TEXT).count()) === 0, "manual: no 'added for you' line");
  await s.shot("manual");
}

module.exports = { run };
