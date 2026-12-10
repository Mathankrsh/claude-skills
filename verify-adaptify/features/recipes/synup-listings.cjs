// synup-listings: the VA creates a business in Synup or links its location
// from the admin Directory Listings queue, and the queue shows the backend's
// progress, Synup's flags and errors. Bot demo_site only. The backend has no
// Synup access here, so a click reaches /train_bot for real and stops at the
// first Synup or Google call with an error the queue must show.
//
// SCREENS env var: a folder for per-state screenshots of the request card.

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");
const PY = path.join(WORK, "article-writer-cloud-repo", "venv", "Scripts", "python.exe");
const SEED = path.join(__dirname, "..", "seeds", "synup-listings.py");
const SCREENS = process.env.SCREENS || "";
const BOT = "demo_site";

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

async function until(fn, timeout = 60000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const value = await fn();
    if (value) return value;
    await new Promise((r) => setTimeout(r, 1000));
  }
  return null;
}

async function run(s) {
  const page = s.page;
  const errors = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  const seed = (mode) => console.log(execFileSync(PY, [SEED, mode], { encoding: "utf8" }).trim());
  const listing = async () => (await s.firestore(`bots/${BOT}`))?.directoryListings || {};
  const card = () => page.locator("div.bg-white.border-b").filter({ hasText: "Demo Business" }).first();
  const shot = async (name) => {
    await s.shot(name);
    if (!SCREENS) return;
    fs.mkdirSync(SCREENS, { recursive: true });
    await card().screenshot({ path: path.join(SCREENS, `${name}.png`) });
  };
  const synupPanel = () => page.locator("div.border-2").filter({ has: page.getByRole("heading", { name: "Synup" }) }).first();

  s.step("1. requested, not linked: only Link shows, and step 1 says to add the business in Synup");
  seed("requested");
  await s.goto(`/seo/admin/content`);
  const tab = page.getByRole("link", { name: "Directory Listings" });
  s.expect(await visible(tab, 120000), "Directory Listings tab shows");
  await tab.click();
  const row = page.getByText("Demo Business", { exact: true }).first();
  s.expect(await visible(row, 90000), "Demo Business request in the queue");
  await row.click();
  const linkField = page.getByLabel("Synup location ID:");
  s.expect(await visible(linkField), "link field shows");
  s.expect((await page.getByRole("button", { name: "Create in Synup" }).count()) === 0, "no Create button");
  s.expect(await visible(page.getByText(/Add the business in Synup\. Check the details below first/)), "step 1 tells the VA to add it in Synup");
  await shot("01-requested");

  s.step("4. Link writes providerLocationId; the sync records why it stopped");
  seed("requested");
  s.expect(await visible(linkField), "link field back after reseed");
  await page.getByRole("button", { name: "Link" }).click();
  s.expect(await visible(page.getByText("Paste the Synup location ID.")), "empty link is refused in the browser");
  await linkField.fill("loc-siterank-z9b4ea");
  await page.getByRole("button", { name: "Link" }).click();
  const linked = await until(async () => {
    const l = await listing();
    return l.providerLocationId ? l : null;
  }, 15000);
  s.expect(linked?.providerLocationId === "loc-siterank-z9b4ea", `providerLocationId written: ${linked?.providerLocationId}`);
  const synced = await until(async () => {
    const l = await listing();
    return l.providerCheckedAt || l.providerError ? l : null;
  }, 90000);
  console.log(`[link] after backend: ${JSON.stringify({ id: synced?.providerLocationId, error: synced?.providerError, checked: synced?.providerCheckedAt })}`);
  s.expect(Boolean(synced?.providerError?.code), `sync recorded an error code: ${synced?.providerError?.code}`);
  s.expect(await visible(page.getByText(/Linked to location/)), "queue shows the link");
  await shot("04-link-stopped");

  s.step("6. linked with directories and Synup flags");
  seed("linked");
  s.expect(await visible(page.getByText(/Linked to location/)), "linked line shows");
  s.expect(await visible(page.getByText("Synup flags these. Fix them in Synup:")), "flags heading shows");
  s.expect(await visible(page.getByText(": Address is missing or invalid.")), "EZLocal flag reason shows");
  s.expect((await page.getByLabel("Directory name").count()) === 4, "the form follows the synced rows (4)");
  s.expect(await visible(page.getByText("All changes saved.")), "the synced rows do not show as unsaved");
  await shot("06-linked");

  s.step("6a. the sync lands while the VA edits one row: the edit stays, the other rows follow, Save keeps both");
  await page.getByLabel("Note for Here").fill("Claimed by phone on 8 Dec.");
  seed("synced");
  const hereLive = page.getByLabel("Live link for Here");
  s.expect(await until(async () => (await hereLive.inputValue()) === "https://wego.here.com/demo", 20000), "the row the VA edited still takes the synced live link");
  s.expect((await page.getByLabel("Note for Here").inputValue()) === "Claimed by phone on 8 Dec.", "the VA's note on that row stays");
  await shot("06a-sync-mid-edit");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const saved = await until(async () => {
    const l = await listing();
    const here = (l.directories || []).find((d) => d.name === "Here");
    return here?.note ? here : null;
  }, 15000);
  s.expect(saved?.status === "live" && saved?.url === "https://wego.here.com/demo" && saved?.note === "Claimed by phone on 8 Dec.", `Save wrote Here live with the note: ${JSON.stringify(saved)}`);

  s.step("6b. Unlink clears the link and its Synup fields; the rows stay");
  await page.getByRole("button", { name: "Unlink" }).click();
  const unlinked = await until(async () => {
    const l = await listing();
    return !l.providerLocationId ? l : null;
  }, 15000);
  s.expect(Boolean(unlinked), "providerLocationId removed");
  s.expect(!unlinked?.providerIssues && !unlinked?.providerCheckedAt, "providerIssues and providerCheckedAt removed");
  s.expect((unlinked?.directories || []).length === 4, `directory rows kept: ${(unlinked?.directories || []).length}`);
  s.expect(await visible(linkField), "link field shows again after unlink");
  await shot("06b-unlinked");


  s.step("8. the Google manager access ask is off: the agency Listings tab shows the request and no card");
  seed("requested");
  await s.goto(`/seo/maps?bot_id=${BOT}&tab=listings`);
  s.expect(await visible(page.getByTestId("directory-listings-status"), 120000), "Listings tab shows the requested listing");
  s.expect((await page.getByTestId("directory-listings-manager-access").count()) === 0, "no manager access card");
  s.expect((await page.getByText("integrations@seostats.io").count()) === 0, "the integration email is not shown");
  await s.shot("08-agency-no-manager-access");

  s.step("9. the admin queue gives the VA no Google step, even when an agency answered the old card");
  seed("manager-added");
  await s.goto(`/seo/admin/content`);
  await page.getByRole("link", { name: "Directory Listings" }).click();
  await page.getByText("Demo Business", { exact: true }).first().click();
  s.expect(await visible(linkField), "request card is open");
  s.expect((await page.getByText(/manager on Google|connect Google/i).count()) === 0, "no manager access note in the queue");
  await shot("09-queue-no-manager-note");

  // SeoCompanySwitcher's img passes fetchPriority on /seo/maps; it predates this feature.
  const relevant = errors.filter((e) => !/favicon|Failed to load resource|fetchPriority/.test(e));
  console.log(`[console] ${relevant.length} errors: ${relevant.slice(0, 5).join(" | ")}`);
  s.expect(relevant.length === 0, `no console errors on the queue (${relevant.length})`);
}

module.exports = { run };
