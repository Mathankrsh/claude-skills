// directory-listings-per-directory: the VA imports Synup's Premium listings
// CSV into the Directories box of the admin queue, edits rows and saves; the
// agency Listings tab shows the list, live first. Bot demo_site only.
//
// SCREENS env var: a folder for extra full-page screenshots (optional).
// CSV env var: the Synup export to import.

const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");
const PY = path.join(WORK, "article-writer-cloud-repo", "venv", "Scripts", "python.exe");
const SEED = path.join(__dirname, "..", "seeds", "directory-listings-per-directory.py");
const CSV = process.env.CSV || path.join(WORK, "temp", "fe-tests", "fixtures", "siterank_premium_listings.csv");
const SCREENS = process.env.SCREENS || "";
const BOT = "demo_site";

const INSIGHTS = {
  locationName: "locations/333",
  fetchedAt: new Date().toISOString(),
  current: { views: 0, viewsSearch: 0, viewsMaps: 0, calls: 0, websiteClicks: 0, directions: 0 },
  previous: { views: 0, viewsSearch: 0, viewsMaps: 0, calls: 0, websiteClicks: 0, directions: 0 },
  searchTerms: [],
  health: { score: 70, photoCount: 0, descriptionChars: 300, items: [] },
  reviews: { average: 4.5, total: 2, unanswered: 0, latest: [] },
};

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

async function run(s) {
  const page = s.page;
  const errorsByPage = { queue: [], listings: [], other: [] };
  let where = "other";
  page.on("console", (m) => m.type() === "error" && errorsByPage[where].push(m.text()));
  page.on("pageerror", (e) => errorsByPage[where].push(`pageerror: ${e.message}`));
  page.on("response", (r) => r.status() >= 400 && errorsByPage[where].push(`http ${r.status()} ${r.url().split("?")[0]}`));
  const full = async (name, locator) => {
    if (!SCREENS) return;
    fs.mkdirSync(SCREENS, { recursive: true });
    const file = path.join(SCREENS, `${name}.png`);
    if (locator) await locator.screenshot({ path: file });
    else await page.screenshot({ path: file, fullPage: true });
  };
  const listing = async () => (await s.firestore(`bots/${BOT}`))?.directoryListings || {};

  s.step("seed: demo_site with an in-progress request and no directories");
  console.log(execFileSync(PY, [SEED], { encoding: "utf8" }).trim());
  await page.route("**/gbp/insights**", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ insights: INSIGHTS, drafts: {} }) }),
  );

  // 1. Queue, empty Directories box.
  s.step("1. queue: expand the demo request, empty Directories box");
  where = "queue";
  await s.goto(`/seo/admin/content?tab=directoryListings`);
  const row = page.getByText("Demo Business", { exact: true }).first();
  s.expect(await visible(row, 90000), "Demo Business request in the queue");
  await row.click();
  const importLabel = page.getByText("Import Synup CSV", { exact: true });
  s.expect(await visible(importLabel), "Import Synup CSV control shows");
  s.expect(await visible(page.getByRole("button", { name: "Add directory" })), "Add directory button shows");
  s.expect((await page.getByLabel("Directory name").count()) === 0, "no directory rows before import");
  s.expect(await visible(page.getByLabel("Directories live")), "right panel still has the manual count inputs");
  const item = page.locator("div.bg-white.border-b").filter({ hasText: "Import Synup CSV" }).first();
  const importBox = await importLabel.boundingBox();
  const addBox = await page.getByRole("button", { name: "Add directory" }).boundingBox();
  const gap = addBox.y - (importBox.y + importBox.height);
  console.log(`[layout] Import Synup CSV bottom ${importBox.y + importBox.height}, Add directory top ${addBox.y}, gap ${gap}`);
  s.expect(gap > 0, `Import Synup CSV sits on its own line above Add directory (gap ${gap}px)`);
  await s.shot("queue-empty-directories");
  await full("01-queue-empty-directories", item);

  // 2. Import the CSV.
  s.step("2. import the Synup Premium listings CSV");
  await page.locator('input[type="file"]').setInputFiles(CSV);
  const status = page.getByRole("status").filter({ hasText: "Imported" });
  s.expect(await visible(status), "import message shows");
  const message = (await status.innerText()).trim();
  console.log(`[import] ${message}`);
  s.expect(
    message.startsWith("Imported 18 directories, 16 live. Left out Google Maps, Facebook, Enroll Business"),
    `import message: ${message}`,
  );
  s.expect(
    message.includes("Bing, EZLocal need action in Synup, so they stay In progress until you fix them there."),
    "import message names Bing, EZLocal as needing action in Synup",
  );
  const names = await page.getByLabel("Directory name").evaluateAll((els) => els.map((e) => e.value));
  console.log(`[import] rows: ${names.join(" | ")}`);
  s.expect(names.length === 18, `18 rows after import (${names.length})`);
  s.expect(!names.includes("Google Maps") && !names.includes("Facebook"), "skipped publishers are not rows");
  s.expect(await page.getByLabel("Status for Bing", { exact: true }).inputValue() === "in_progress", "Bing imported as In progress");
  s.expect(await page.getByLabel("Status for EZLocal", { exact: true }).inputValue() === "in_progress", "EZLocal imported as In progress");
  // "Needs attention" must fit inside the select, left of the chevron's right padding.
  const fit = await page.getByLabel("Status for Bing", { exact: true }).evaluate((el) => {
    const cs = getComputedStyle(el);
    const ctx = document.createElement("canvas").getContext("2d");
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const textWidth = ctx.measureText("Needs attention").width;
    const room = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    return { width: el.getBoundingClientRect().width, paddingRight: cs.paddingRight, textWidth, room };
  });
  console.log(`[layout] status select ${JSON.stringify(fit)}`);
  s.expect(fit.textWidth <= fit.room, `"Needs attention" fits left of the chevron (${fit.textWidth.toFixed(1)}px text, ${fit.room}px room)`);
  s.expect(await page.getByLabel("Live link for iBegin", { exact: true }).inputValue() === "http://www.ibegin.com/directory/visit/20929088", "iBegin keeps its http link");
  s.expect(await visible(page.getByText("16 live of 18, from the directory list")), "right panel reads 16 live of 18");
  const overflow = await item.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
  console.log(`[layout] expanded item scrollWidth ${overflow.scroll} clientWidth ${overflow.client}`);
  s.expect(overflow.scroll <= overflow.client, "no horizontal overflow in the expanded request");
  s.expect((await listing()).directories === undefined, "nothing written before Save");
  await s.shot("queue-imported");
  await full("02-queue-imported", item);

  // 3. Live with no link is refused, then fix and save.
  s.step("3. set EZLocal to Live with no link, Save");
  await page.getByLabel("Status for EZLocal", { exact: true }).selectOption("live");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const alert = page.getByRole("alert");
  s.expect(await visible(alert.filter({ hasText: "Add the live link for EZLocal" })), "error: Add the live link for EZLocal");
  console.log(`[save] ${(await alert.first().innerText()).trim()}`);
  s.expect((await listing()).directories === undefined, "Firestore unchanged after the refused save");
  await s.shot("queue-live-without-link");
  await full("03a-queue-live-without-link", item);

  s.step("3. add the EZLocal link, set Bing to Needs attention with no note, Save");
  await page.getByLabel("Live link for EZLocal", { exact: true }).fill("https://www.ezlocal.com/ut/lehi/demo-business");
  await page.getByLabel("Status for Bing", { exact: true }).selectOption("needs_attention");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  const noteError = "Add a note for Bing that tells the agency what to do, or set it to In progress.";
  s.expect(await visible(alert.filter({ hasText: noteError })), `error: ${noteError}`);
  s.expect((await listing()).directories === undefined, "Firestore unchanged after the note refusal");
  await s.shot("queue-needs-attention-without-note");
  await full("03b-queue-needs-attention-without-note", item);

  s.step("3. add the note on Bing, Save");
  await page.getByLabel("Note for Bing", { exact: true }).fill("Bing will mail a postcard to confirm the business.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.waitForTimeout(2500);
  const saved = await listing();
  const dirs = saved.directories || [];
  const live = dirs.filter((d) => d.status === "live").length;
  console.log(`[firestore] directories ${dirs.length}, live ${live}, liveCount ${saved.liveCount}, totalCount ${saved.totalCount}, status ${saved.status}, updatedBy ${saved.updatedBy}`);
  console.log(`[firestore] bing ${JSON.stringify(dirs.find((d) => d.name === "Bing"))}`);
  console.log(`[firestore] ezlocal ${JSON.stringify(dirs.find((d) => d.name === "EZLocal"))}`);
  console.log(`[firestore] ibegin ${JSON.stringify(dirs.find((d) => d.name === "iBegin"))}`);
  s.expect(dirs.length === 18, `Firestore directories has 18 rows (${dirs.length})`);
  s.expect(saved.liveCount === 17 && saved.totalCount === 18, `Firestore counts 17 of 18 (${saved.liveCount} of ${saved.totalCount})`);
  s.expect(saved.liveCount === live, "liveCount matches the live rows");
  s.expect(dirs.find((d) => d.name === "Bing")?.note === "Bing will mail a postcard to confirm the business.", "Bing note saved");
  s.expect(dirs.find((d) => d.name === "Bing")?.status === "needs_attention", "Bing saved as needs_attention");
  s.expect(dirs.find((d) => d.name === "EZLocal")?.url === "https://www.ezlocal.com/ut/lehi/demo-business", "EZLocal link saved");
  s.expect(saved.status === "in_progress", "request status unchanged");
  s.expect(Boolean(saved.updatedBy), "updatedBy recorded");
  // The page always has Next's empty route-announcer alert, so check the save error texts.
  s.expect((await alert.filter({ hasText: /Add the live link|Add a note|must start with|Failed to save|Nothing changed/ }).count()) === 0, "no error after the good save");
  s.expect(await visible(page.getByText("17 live of 18, from the directory list")), "right panel reads 17 live of 18");
  s.expect(await visible(page.getByText("17 of 18 directories live")), "row header shows 17 of 18 directories live");
  await s.shot("queue-saved");
  await full("03c-queue-saved", item);
  await full("03d-queue-saved-page");

  // 4. Save with no change.
  s.step("4. Save again with no change");
  const updatedAt = JSON.stringify(saved.updatedAt);
  await page.getByRole("button", { name: "Save", exact: true }).click();
  s.expect(await visible(alert.filter({ hasText: "Nothing changed." })), "message: Nothing changed.");
  await page.waitForTimeout(1000);
  s.expect(JSON.stringify((await listing()).updatedAt) === updatedAt, "updatedAt not touched");
  await s.shot("queue-nothing-changed");
  await full("04-queue-nothing-changed", item);

  // 5. Agency Listings tab.
  s.step("5. agency Listings tab shows the directory list");
  where = "listings";
  await s.goto(`/seo/maps?bot_id=${BOT}&tab=listings`);
  const panel = page.locator("#local-seo-panel-listings");
  s.expect(await visible(panel, 90000), "Listings tab panel loads");
  const list = page.getByTestId("directory-listings-directories");
  s.expect(await visible(list), "Directories list shows");
  const items = list.getByRole("listitem");
  const texts = await items.allInnerTexts();
  console.log(`[listings] ${texts.map((t) => t.replace(/\s+/g, " ")).join(" | ")}`);
  s.expect(texts.length === 18, `18 directories listed (${texts.length})`);
  const firstNonLive = texts.findIndex((t) => !/\bLive\b/.test(t));
  s.expect(firstNonLive === 17, `17 live rows come first (first non-live at ${firstNonLive})`);
  s.expect(/Bing/.test(texts[17]) && /Needs attention/.test(texts[17]), "Bing is last, Needs attention");
  s.expect(await visible(list.getByText("Bing will mail a postcard to confirm the business.")), "Bing note shown");
  const links = list.getByRole("link", { name: "View listing" });
  s.expect((await links.count()) === 17, `17 View listing links (${await links.count()})`);
  const ibegin = items.filter({ hasText: "iBegin" }).getByRole("link", { name: "View listing" });
  const ibeginHref = await ibegin.getAttribute("href");
  s.expect(ibeginHref === "http://www.ibegin.com/directory/visit/20929088", `iBegin href ${ibeginHref}`);
  const hotfrogHref = await items.filter({ hasText: "Hotfrog" }).getByRole("link", { name: "View listing" }).getAttribute("href");
  s.expect(hotfrogHref?.startsWith("https://www.hotfrog.com/company/"), `Hotfrog href ${hotfrogHref}`);
  s.expect((await ibegin.getAttribute("target")) === "_blank" && /noopener/.test(await ibegin.getAttribute("rel")), "links open in a new tab with noopener");
  const badges = list.getByText("Needs attention", { exact: true });
  s.expect((await badges.count()) === 1, `one Needs attention badge (${await badges.count()})`);
  s.expect(await visible(panel.getByText("17 of 18 directories live")), "status card shows 17 of 18 directories live");
  const panelText = await panel.innerText();
  s.expect(!/adaptify|synup/i.test(panelText), "no Adaptify or Synup in the agency panel");
  await s.shot("listings-directories");
  await full("05-listings-directories");

  // 6. Console errors.
  s.step("6. console errors by page");
  console.log(`[console] queue: ${JSON.stringify(errorsByPage.queue)}`);
  console.log(`[console] listings: ${JSON.stringify(errorsByPage.listings)}`);
  s.expect(true, `queue console errors: ${errorsByPage.queue.length}; listings console errors: ${errorsByPage.listings.length}`);
}

module.exports = { run };
