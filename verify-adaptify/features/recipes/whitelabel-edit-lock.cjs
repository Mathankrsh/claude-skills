// whitelabel-edit-lock: same user in a second tab vs another user's lock.
// Needs only the base seed. Writes teams/<uid>.whitelabelEditLock on the emulator.
// EXPECT_SAME_USER_BLOCKED=1 flips the tab B check for a "before" run on origin/main.

const path = require("path");
const fs = require("fs");
const { execFileSync } = require("child_process");

const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");
const PY = path.join(WORK, "article-writer-cloud-repo", "venv", "Scripts", "python.exe");
const FS_PY = path.join(WORK, "dev", "drive", "fs.py");
const OUT = process.argv[process.argv.indexOf("--out") + 1];
const PAGE = "/seo/my-account/white-label-settings";
const BANNER = /is currently editing these settings/;
const EXPECT_BLOCKED = process.env.EXPECT_SAME_USER_BLOCKED === "1";

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

async function shotTab(page, name) {
  await page.screenshot({ path: path.join(OUT, `tabB-${name}.png`) });
  fs.writeFileSync(path.join(OUT, `tabB-${name}.aria.txt`), await page.locator("body").ariaSnapshot());
}

async function guard(page, blocked) {
  // Same production Firebase block the session puts on its own page.
  const host = /^((firestore|identitytoolkit|securetoken|firebasestorage|firebaseinstallations)\.googleapis\.com|.*\.firebaseio\.com)$/;
  await page.route((u) => host.test(u.hostname), (route) => {
    blocked.push(route.request().url().split("?")[0]);
    return route.abort("blockedbyclient");
  });
}

async function teamLock(s, uid) {
  const team = await s.firestore(`teams/${uid}`);
  return team ? team.whitelabelEditLock || null : null;
}

async function run(s) {
  const tabA = s.page;
  const user = await tabA.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.startsWith("firebase:authUser"));
    return k ? JSON.parse(localStorage.getItem(k)) : null;
  });
  // Firebase may keep the auth user in IndexedDB instead; fall back to the seeded team owner.
  let uid = user && user.uid;
  if (!uid) {
    const out = execFileSync(PY, [FS_PY, "list", "teams", "--limit", "20"], { encoding: "utf8" });
    const teams = JSON.parse(out.slice(out.indexOf("{")));
    uid = Object.keys(teams).find((id) => teams[id].ownerEmail === "test@adaptify.dev");
  }
  s.expect(Boolean(uid), `found the test user's team id (${uid})`);

  s.step("tab A: open White-label settings and click the DOMAIN section");
  await s.goto(PAGE);
  const section = tabA.locator("#white-label-reporting div.border-2").first();
  s.expect(await visible(tabA.getByText("DOMAIN", { exact: true })), "tab A shows the DOMAIN section");
  s.expect(!(await tabA.getByText(BANNER).count()), "tab A shows no lock banner");
  await section.click();
  await tabA.waitForTimeout(2500);
  const lockA = await teamLock(s, uid);
  s.expect(lockA && lockA.email === "test@adaptify.dev", `tab A took the lock (email=${lockA && lockA.email})`);
  s.expect(lockA && /^session-/.test(lockA.ownerSessionId || ""), `lock has tab A's session id (${lockA && lockA.ownerSessionId})`);
  await s.shot("tabA-locked-by-me");
  await tabA.keyboard.press("Escape");

  s.step("tab B: same user opens the same page in a new tab while tab A is still open");
  const blocked = [];
  const tabB = await tabA.context().newPage();
  await guard(tabB, blocked);
  await tabB.goto(tabA.url().split("/seo/")[0] + PAGE, { waitUntil: "domcontentloaded" });
  s.expect(await visible(tabB.getByText("DOMAIN", { exact: true })), "tab B shows the DOMAIN section");
  await tabB.waitForTimeout(3000);
  const bannerB = (await tabB.getByText(BANNER).count()) > 0;
  await shotTab(tabB, "same-user");
  if (EXPECT_BLOCKED) {
    s.expect(bannerB, "BEFORE: tab B is blocked by the user's own tab A");
    s.expect(await visible(tabB.getByText("test@adaptify.dev")), "BEFORE: the banner names the user's own email");
  } else {
    s.expect(!bannerB, "tab B is not blocked by the user's own tab A");
    await tabB.locator("#white-label-reporting div.border-2").first().click();
    await tabB.waitForTimeout(2500);
    const lockB = await teamLock(s, uid);
    s.expect(
      lockB && lockB.email === "test@adaptify.dev" && lockB.ownerSessionId !== lockA.ownerSessionId,
      `tab B took the lock over (session ${lockB && lockB.ownerSessionId})`,
    );
    await shotTab(tabB, "same-user-took-lock");
    await tabB.keyboard.press("Escape");
  }

  s.step("another user holds a fresh lock: both tabs must be blocked");
  execFileSync(PY, [FS_PY, "set", `teams/${uid}`, JSON.stringify({
    whitelabelEditLock: { email: "other@agency.dev", ownerSessionId: "session-other", ownerToken: "lock-other", timestamp: Date.now() },
  })], { encoding: "utf8" });
  await tabB.waitForTimeout(2500);
  s.expect(await visible(tabB.getByText(BANNER), 10000), "tab B shows the lock banner for another user");
  s.expect(await visible(tabB.getByText("other@agency.dev"), 5000), "the banner names other@agency.dev");
  await shotTab(tabB, "other-user");
  s.expect(await visible(tabA.getByText("other@agency.dev"), 10000), "tab A is blocked by other@agency.dev too");
  await s.shot("tabA-other-user");

  s.expect(blocked.length === 0, `tab B made no production Firebase requests (${blocked.length})`);
  execFileSync(PY, [FS_PY, "set", `teams/${uid}`, JSON.stringify({ whitelabelEditLock: null })], { encoding: "utf8" });
}

module.exports = { run };
