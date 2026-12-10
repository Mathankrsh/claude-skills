// labs: an agency owner opens My Account > Labs and switches Google Business
// Profile on for the whole agency, then off after a confirmation. A guest of
// another agency gets 403 from the same endpoint.
// Needs seeds/labs.py.

const path = require("path");
const { execFileSync } = require("child_process");

const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");
const PY = path.join(WORK, "article-writer-cloud-repo", "venv", "Scripts", "python.exe");
const FS_PY = path.join(WORK, "dev", "drive", "fs.py");
const PAGE = "/seo/my-account?section=labs";
const AUTH = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1";
const BACKEND = "http://127.0.0.1:8000";

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

function ownerUid() {
  const out = execFileSync(PY, [FS_PY, "list", "teams", "--limit", "20"], { encoding: "utf8" });
  const teams = JSON.parse(out.slice(out.indexOf("{")));
  return Object.keys(teams).find((id) => teams[id].ownerEmail === "test@adaptify.dev");
}

async function waitFor(s, docPath, test, timeoutMs = 30000) {
  const start = Date.now();
  let doc = null;
  while (Date.now() - start < timeoutMs) {
    doc = await s.firestore(docPath);
    if (doc && test(doc)) return doc;
    await new Promise((r) => setTimeout(r, 1000));
  }
  return doc;
}

async function guestToken() {
  const body = { email: "guest@labs.test", password: "testtest123", returnSecureToken: true };
  let res = await fetch(`${AUTH}/accounts:signUp?key=fake`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!res.ok) {
    res = await fetch(`${AUTH}/accounts:signInWithPassword?key=fake`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  }
  return (await res.json()).idToken;
}

async function emulatorToken(email, claims) {
  const body = { email, password: "testtest123", returnSecureToken: true };
  const call = (op, payload, headers = {}) => fetch(`${AUTH}/${op}?key=fake`, {
    method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(payload),
  }).then((r) => r.json());
  let signed = await call("accounts:signInWithPassword", body);
  if (!signed.idToken) signed = await call("accounts:signUp", body);
  if (claims) {
    // The Auth emulator takes custom claims from any bearer token.
    await call("accounts:update", { localId: signed.localId, customAttributes: JSON.stringify(claims) }, { Authorization: "Bearer owner" });
    signed = await call("accounts:signInWithPassword", body);
  }
  return { uid: signed.localId, token: signed.idToken };
}

async function run(s) {
  const page = s.page;
  const uid = ownerUid();
  s.expect(Boolean(uid), `found the test user's team (${uid})`);
  const gbpSwitch = () => page.getByRole("switch", { name: /Google Business Profile/ });

  s.step("open My Account > Labs");
  await s.goto(PAGE);
  s.expect(await visible(page.getByText("Labs", { exact: true }).nth(1)), "Labs heading shows");
  s.expect(await visible(page.getByRole("button", { name: /Labs/ })), "sidebar lists Labs");
  s.expect(await visible(gbpSwitch()), "Google Business Profile row shows");
  s.expect((await gbpSwitch().getAttribute("aria-checked")) === "false", "switch starts off");
  await s.shot("labs-off");

  s.step("switch Google Business Profile on");
  await gbpSwitch().click();
  const team = await waitFor(s, `teams/${uid}`, (t) => t.gbpBeta === true);
  s.expect(team.gbpBeta === true, `team gbpBeta=${team.gbpBeta}`);
  s.expect((team.labsChanges || {}).gbpBeta && team.labsChanges.gbpBeta.by === uid, `labsChanges.gbpBeta.by=${JSON.stringify((team.labsChanges || {}).gbpBeta)}`);
  const owner = await waitFor(s, `users/${uid}`, (u) => !("gbpBeta" in u));
  s.expect(!("gbpBeta" in owner), "owner's own gbpBeta removed");
  const member = await s.firestore("users/zz-labs-member");
  s.expect(!("gbpBeta" in member), "member's own gbpBeta removed");
  const outsider = await s.firestore("users/zz-labs-outsider");
  s.expect(outsider.gbpBeta === false, "user on no shared team keeps gbpBeta=false");
  await page.waitForTimeout(1500);
  s.expect((await gbpSwitch().getAttribute("aria-checked")) === "true", "switch shows on");
  s.expect(await visible(page.getByRole("link", { name: "Open a website to connect its Google Business Profile" }), 5000), "next step link shows after turning on");
  await s.shot("labs-on");
  await gbpSwitch().focus();
  await s.shot("labs-on-focus");

  s.step("reload: the switch stays on");
  await s.goto(PAGE);
  s.expect(await visible(gbpSwitch()), "row shows after reload");
  await page.waitForTimeout(1500);
  s.expect((await gbpSwitch().getAttribute("aria-checked")) === "true", "switch still on after reload");

  s.step("a teammate's later switch shows here");
  execFileSync(PY, [FS_PY, "set", `teams/${uid}`, JSON.stringify({ gbpBeta: false })], { encoding: "utf8" });
  await page.waitForTimeout(3000);
  s.expect((await gbpSwitch().getAttribute("aria-checked")) === "false", "switch follows the team doc when someone else turns it off");
  execFileSync(PY, [FS_PY, "set", `teams/${uid}`, JSON.stringify({ gbpBeta: true })], { encoding: "utf8" });
  await page.waitForTimeout(3000);
  s.expect((await gbpSwitch().getAttribute("aria-checked")) === "true", "and when they turn it back on");

  s.step("switch off asks first; Keep it on changes nothing");
  await gbpSwitch().click();
  s.expect(await visible(page.getByText("Turn off Google Business Profile?"), 5000), "confirmation asks before turning off");
  s.expect(await visible(page.getByText(/Connected profiles stay linked/), 5000), "confirmation says what is kept");
  s.expect(await visible(page.getByText(/map ranking scans, profile updates and automatic review replies stop too/), 5000), "confirmation names the other work that stops");
  await s.shot("labs-confirm-off");
  await page.getByRole("button", { name: "Keep it on" }).click();
  await page.waitForTimeout(1500);
  const kept = await s.firestore(`teams/${uid}`);
  s.expect(kept.gbpBeta === true, "Keep it on leaves the team on");
  s.expect((await gbpSwitch().getAttribute("aria-checked")) === "true", "switch still on");

  s.step("confirm turning off");
  await gbpSwitch().click();
  await page.getByRole("button", { name: "Turn off", exact: true }).click();
  const off = await waitFor(s, `teams/${uid}`, (t) => t.gbpBeta === false);
  s.expect(off.gbpBeta === false, `team gbpBeta=${off.gbpBeta} after turning off`);
  await page.waitForTimeout(1500);
  s.expect((await gbpSwitch().getAttribute("aria-checked")) === "false", "switch shows off");
  await s.shot("labs-off-again");

  s.step("1440 px and 375 px");
  await page.setViewportSize({ width: 1440, height: 900 });
  await s.goto(PAGE);
  s.expect(await visible(gbpSwitch()), "row shows at 1440 px");
  await s.shot("labs-1440");
  await page.setViewportSize({ width: 375, height: 812 });
  await s.goto(PAGE);
  s.expect(await visible(gbpSwitch()), "row shows at 375 px");
  await s.shot("labs-375");
  await page.setViewportSize({ width: 1280, height: 900 });

  s.step("a guest of another agency gets 403; a beta outside Labs gets 404");
  const token = await guestToken();
  s.expect(Boolean(token), "guest signed in on the Auth emulator");
  const post = (key) => fetch(`${BACKEND}/labs/switch`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ key, enabled: false }),
  });
  const guestRes = await post("gbpBeta");
  s.expect(guestRes.status === 403, `guest POST /labs/switch gbpBeta => ${guestRes.status}`);
  const agency = await s.firestore("teams/zz-labs-agency");
  s.expect(agency.gbpBeta === true, "guest's agency team unchanged");
  const closedRes = await post("portfolioAgent");
  s.expect(closedRes.status === 404, `POST /labs/switch portfolioAgent => ${closedRes.status}`);

  s.step("staff impersonating the owner: the change records the staff uid");
  const ownerLogin = await emulatorToken("test@adaptify.dev");
  const staff = await emulatorToken("staff@labs.test", { role: "admin" });
  s.expect(ownerLogin.uid === uid && Boolean(staff.token), `owner ${ownerLogin.uid} and staff ${staff.uid} signed in`);
  const staffRes = await fetch(`${BACKEND}/labs/switch`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${ownerLogin.token}`,
      "X-Admin-Authorization": `Bearer ${staff.token}`,
    },
    body: JSON.stringify({ key: "gbpBeta", enabled: true }),
  });
  s.expect(staffRes.status === 200, `owner + staff POST /labs/switch gbpBeta => ${staffRes.status}`);
  const recorded = await waitFor(s, `teams/${uid}`, (t) => t.gbpBeta === true && (t.labsChanges || {}).gbpBeta && t.labsChanges.gbpBeta.admin);
  const change = (recorded.labsChanges || {}).gbpBeta || {};
  s.expect(change.by === uid && change.admin === staff.uid, `labsChanges.gbpBeta=${JSON.stringify(change)}`);
  const badRes = await fetch(`${BACKEND}/labs/switch`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${ownerLogin.token}`, "X-Admin-Authorization": "Bearer not-a-token" },
    body: JSON.stringify({ key: "gbpBeta", enabled: false }),
  });
  s.expect(badRes.status === 403, `a staff token that does not verify => ${badRes.status}`);
  const still = await s.firestore(`teams/${uid}`);
  s.expect(still.gbpBeta === true, "the refused call changed nothing");

  s.step("a later change by the owner alone drops the staff name");
  const ownerRes = await fetch(`${BACKEND}/labs/switch`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${ownerLogin.token}` },
    body: JSON.stringify({ key: "gbpBeta", enabled: false }),
  });
  s.expect(ownerRes.status === 200, `owner POST /labs/switch gbpBeta off => ${ownerRes.status}`);
  const after = await waitFor(s, `teams/${uid}`, (t) => t.gbpBeta === false);
  const last = (after.labsChanges || {}).gbpBeta || {};
  s.expect(last.by === uid && last.enabled === false && !("admin" in last) && Boolean(last.at), `labsChanges.gbpBeta=${JSON.stringify(last)}`);
}

module.exports = { run };
