// local-seo-alex-design: the Local SEO beta page in Aleksandar's "1b" design,
// on the seeded scans. Rankings (default tab, keyword pills, switch keyword,
// date picker and Compare, Who ranks with our row, next scan, Customers from
// Google from saved totals and from the daily fallback, Add keyword and
// delete it with Firestore read back), Profile (card, With updates, Update on
// Google, Update all), Reviews (reply setting, Edit + Post reply, Post all),
// Posts (auto-post switch), Listings (directories, Bing note, reply box), and
// Rankings at 375 px. Needs the base seed; runs its own.
//
// GET /gbp/insights and POST /gbp/drafts/* are answered here: drafts live in a
// backend-only doc and approving would call Google. Each POST body is kept so
// the checks prove what the page sends.

const path = require("path");
const { execFileSync } = require("child_process");

const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");
const PY = path.join(WORK, "article-writer-cloud-repo", "venv", "Scripts", "python.exe");
// local-seo-polish.py runs local-seo-alex-design.py, then adds the logo,
// photos, a post's header image and a 10-competitor scan.
const SEED = path.join(__dirname, "..", "seeds", "local-seo-polish.py");
const BOT = "zz-verify-gbp-bot";
const DAY = 24 * 60 * 60 * 1000;
const LOGO = "https://picsum.photos/id/1062/160/160";
const PHOTO = "https://picsum.photos/id/1031/800/600";
const HEADER_IMAGE = "https://picsum.photos/id/1067/800/450";
const dayMonth = (ms) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric" });

// Where our row sits in the Who ranks list, against the list's visible box.
async function ownRowPlace(aside) {
  return aside.locator("ol").first().evaluate((list) => {
    const rows = [...list.querySelectorAll(":scope > li")];
    const own = rows.find((li) => li.textContent.includes("ZZ Verify Roofing"));
    const box = list.getBoundingClientRect();
    const r = own.getBoundingClientRect();
    return {
      rows: rows.length,
      index: rows.indexOf(own),
      label: own.textContent.trim().split(/\s+/)[0],
      scrolls: list.scrollHeight > list.clientHeight + 1,
      inView: r.top >= box.top - 1 && r.bottom <= box.bottom + 1,
      atBottom: Math.abs(r.bottom - box.bottom) <= 2,
      listHeight: Math.round(box.height),
    };
  });
}

async function scrollList(aside, to) {
  await aside.locator("ol").first().evaluate((list, where) => {
    list.scrollTop = where === "top" ? 0 : list.scrollHeight;
  }, to);
  await aside.page().waitForTimeout(150);
}

// The map column's bottom against the side column's bottom: no gap between.
async function mapGap(aside) {
  return aside.evaluate((el) => {
    const map = el.previousElementSibling.getBoundingClientRect();
    const side = el.getBoundingClientRect();
    return { gap: Math.round(side.bottom - map.bottom), map: Math.round(map.height), side: Math.round(side.height) };
  });
}

const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
// 180 days ending yesterday (UTC), as the backend stores them. Values vary by
// day so the two 28-day windows differ.
const DAILY = Array.from({ length: 180 }, (_, i) => {
  const ms = Date.now() - (180 - i) * DAY;
  return { date: iso(ms), search: 10, maps: 8, calls: i % 3, websiteClicks: 2 + (i % 2), directions: i % 4 === 0 ? 1 : 0 };
});

const item = (key, label, status, points, max) => ({ key, label, status, points, max });
const INSIGHTS = {
  locationName: "locations/222",
  fetchedAt: new Date().toISOString(),
  current: { views: 61, viewsSearch: 33, viewsMaps: 28, calls: 9, websiteClicks: 14, directions: 5 },
  previous: { views: 63, viewsSearch: 25, viewsMaps: 38, calls: 7, websiteClicks: 11, directions: 4 },
  daily: DAILY,
  searchTerms: [
    { term: "zz verify roofing", value: 25 },
    { term: "roof leak repair", value: 40 },
    { term: "Roofing contractor", value: 30 },
    { term: "metal roofing", threshold: 15 },
  ],
  health: {
    score: 55,
    photoCount: 0,
    descriptionChars: 20,
    items: [
      item("description", "Business description", "weak", 10, 20),
      item("primaryCategory", "Primary category", "done", 10, 10),
      item("extraCategories", "Extra categories", "missing", 0, 5),
      item("phone", "Phone number", "done", 10, 10),
      item("website", "Website", "done", 10, 10),
      item("hours", "Opening hours", "done", 10, 10),
      item("photos", "Photos", "missing", 0, 15),
      item("services", "Services", "missing", 0, 10),
      item("reviews", "Reviews", "weak", 5, 10),
    ],
  },
  reviews: {
    average: 4.2,
    total: 4,
    unanswered: 3,
    latest: [
      { reviewId: "r3", stars: 5, comment: "New roof in two days. Spotless yard after.", reviewer: "Maria G.", createTime: "2026-11-25T15:00:00Z", replied: false },
      { reviewId: "r4", stars: 2, comment: "Took three weeks to get a quote.", reviewer: "Tom B.", createTime: "2026-11-20T15:00:00Z", replied: false },
      { reviewId: "r5", stars: 4, comment: "Good work on the gutters.", reviewer: "Dana P.", createTime: "2026-11-12T15:00:00Z", replied: false },
      { reviewId: "r1", stars: 5, comment: "Fixed our leak in one visit.", reviewer: "Ryan T.", createTime: "2026-10-05T10:00:00Z", replied: true },
    ],
  },
};
const DESCRIPTION = "ZZ Verify Roofing is a family-run roofer in Riverton. We repair leaks, replace shingle and metal roofs, and help after storms.";
const DRAFTS = {
  locationName: "locations/222",
  profile: {
    description: { status: "ready", before: "Roofing in Riverton.", proposed: DESCRIPTION },
    categories: {
      status: "ready",
      before: [],
      proposed: [
        { name: "categories/gcid:gutter_cleaning_service", displayName: "Gutter cleaning service", reason: "2 of the top 3 competitors use it." },
        { name: "categories/gcid:siding_contractor", displayName: "Siding contractor", reason: "Your site writes about siding repairs." },
      ],
    },
    services: {
      status: "ready",
      before: [],
      proposed: [
        { serviceTypeId: "job_type_id:roof_repair", displayName: "Roof repair", description: "We find and fix leaks fast." },
        { serviceTypeId: null, displayName: "Storm damage help", description: "We help with storm damage claims." },
      ],
    },
  },
  reviews: {
    r3: { status: "ready", stars: 5, reviewer: "Maria G.", proposed: "Thank you, Maria! We are glad the new roof went quickly." },
    r4: { status: "ready", stars: 2, reviewer: "Tom B.", proposed: "Tom, we are sorry the quote took so long. Please call us so we can make it right." },
    r5: { status: "ready", stars: 4, reviewer: "Dana P.", proposed: "Thanks, Dana! Happy to help with the gutters." },
  },
};

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

function seed() {
  console.log(execFileSync(PY, [SEED], { encoding: "utf8", env: { ...process.env, PYTHONWARNINGS: "ignore" } }).trim());
}

// The seed's grid: rank = min(21, base + 2|row-3| + 2|col-3|), averaged to one decimal.
function gridAverage(base) {
  let sum = 0;
  for (let r = 0; r < 7; r += 1) for (let c = 0; c < 7; c += 1) sum += Math.min(21, base + 2 * Math.abs(r - 3) + 2 * Math.abs(c - 3));
  return Math.round((sum / 49) * 10) / 10;
}

// The daily fallback: the 28 days before a scan's (UTC) day.
function dailyTotals(runMs) {
  const end = iso(runMs - DAY);
  const start = iso(runMs - 28 * DAY);
  const t = { calls: 0, websiteClicks: 0, directions: 0 };
  for (const d of DAILY) if (d.date >= start && d.date <= end) for (const k of Object.keys(t)) t[k] += d[k];
  return { ...t, all: t.calls + t.websiteClicks + t.directions };
}

// The selected tab must match the panel on screen: aria-selected, one
// selected tab, the ?tab query, and the purple underline only under it. The
// wait lets the underline's colour transition finish before a screenshot.
async function openTab(s, name, panel) {
  const tab = s.page.getByRole("tab", { name: new RegExp(`^${name}`) });
  await tab.click();
  await s.page.mouse.move(0, 0);
  await s.page.waitForTimeout(400);
  await checkTab(s, name, panel);
}

async function checkTab(s, name, panel) {
  const tab = s.page.getByRole("tab", { name: new RegExp(`^${name}`) });
  s.expect(await visible(s.page.locator(`#local-seo-panel-${panel}`), 30000), `${name} panel shows`);
  s.expect((await tab.getAttribute("aria-selected")) === "true", `${name} tab is selected while its panel shows`);
  s.expect((await s.page.getByRole("tab", { selected: true }).count()) === 1, `exactly one selected tab on ${name}`);
  const underlines = await s.page.getByRole("tab").evaluateAll((tabs) =>
    tabs.map((t) => ({ name: t.id, line: getComputedStyle(t).borderBottomColor })),
  );
  const coloured = underlines.filter((u) => u.line !== "rgba(0, 0, 0, 0)").map((u) => u.name);
  s.expect(JSON.stringify(coloured) === JSON.stringify([`local-seo-tab-${panel}`]), `only the ${name} tab is underlined (${JSON.stringify(coloured)})`);
}

const fmt = (n) => Intl.NumberFormat("en-US").format(n);

const FS = path.join(WORK, "dev", "drive", "fs.py");
// Merge fields into an emulator doc, as the backend would.
function fsSet(docPath, fields) {
  execFileSync(PY, [FS, "set", docPath, JSON.stringify(fields)], { encoding: "utf8", env: { ...process.env, PYTHONWARNINGS: "ignore" } });
}

// A primary button is filled with the brand colour; an outline one is white.
async function isPrimary(button) {
  const bg = await button.first().evaluate((el) => getComputedStyle(el).backgroundColor);
  return bg !== "rgb(255, 255, 255)" && bg !== "rgba(0, 0, 0, 0)";
}

async function run(s) {
  s.step("seed: keywords, 3 category runs, 2 emergency runs, listings");
  seed();

  const posts = [];
  let failInsights = false;
  await s.page.route("**/gbp/insights**", (route) =>
    failInsights
      ? route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ detail: "boom" }) })
      : route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ insights: INSIGHTS, drafts: DRAFTS }) }),
  );
  await s.page.route("**/gbp/drafts/**", (route) => {
    const request = route.request();
    posts.push({ url: request.url(), body: JSON.parse(request.postData() || "{}") });
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "applied" }) });
  });

  const runDoc = (id) => s.firestore(`bots/${BOT}/analyticsLocal/${id}`);
  const firstMs = (await runDoc("zz-verify-heatmap-first")).createdAtUnix * 1000;
  const recentMs = (await runDoc("zz-verify-heatmap-recent")).createdAtUnix * 1000;
  const bot = () => s.firestore(`bots/${BOT}`);

  // ---- Rankings -----------------------------------------------------------
  s.step("rankings: lands by default, no Overview tab");
  await s.goto(`/seo/maps?bot_id=${BOT}`);
  const rankingsTab = s.page.getByRole("tab", { name: /^Rankings/ });
  s.expect(await visible(rankingsTab, 90000), "tab bar loads");
  s.expect((await rankingsTab.getAttribute("aria-selected")) === "true", "Rankings is the selected tab without ?tab");
  s.expect((await s.page.getByRole("tab").count()) === 5, `five tabs (${await s.page.getByRole("tab").count()})`);
  s.expect((await s.page.getByRole("tab", { name: /Overview/ }).count()) === 0, "no Overview tab");
  await checkTab(s, "Rankings", "rankings");
  s.expect((await s.page.getByRole("button", { name: "Share with client" }).count()) === 0, "no Share with client button");
  s.expect(await visible(s.page.getByRole("button", { name: "Google Business Profile settings" })), "header has the settings button");

  s.step("rankings: keyword pills show each keyword's latest average");
  const catPill = s.page.getByRole("button", { name: /^"Roofing contractor"/ });
  const emPill = s.page.getByRole("button", { name: /^"emergency roof repair"/ });
  s.expect(await visible(catPill, 60000), "category pill shows");
  const a4 = gridAverage(4);
  const a6 = gridAverage(6);
  s.expect((await catPill.innerText()).includes(String(a4)), `category pill shows ${a4} (${await catPill.innerText()})`);
  s.expect((await emPill.innerText()).includes(String(a6)), `emergency pill shows ${a6} (${await emPill.innerText()})`);
  s.expect((await catPill.getAttribute("aria-pressed")) === "true", "first keyword is selected");
  const pillShape = await catPill.evaluate((button) => {
    const pill = button.parentElement;
    return {
      pillBorder: getComputedStyle(pill).borderTopWidth,
      pillRadius: getComputedStyle(pill).borderTopLeftRadius,
      labelBorder: getComputedStyle(button).borderTopWidth,
      xInside: Boolean(pill.querySelector('[aria-label="Stop tracking Roofing contractor"]')),
    };
  });
  s.expect(pillShape.xInside && pillShape.pillBorder === "2px" && pillShape.labelBorder === "0px" && parseFloat(pillShape.pillRadius) > 100,
    `pill is one rounded bordered element with the remove button inside (${JSON.stringify(pillShape)})`);

  s.step("rankings: KPIs, Who ranks with our row, next scan, legend");
  const aside = s.page.locator("aside");
  s.expect(await visible(aside.getByText("Average position")), "KPIs show");
  s.expect((await aside.innerText()).includes(String(a4)), `average position ${a4} for the latest scan`);
  s.expect(await visible(aside.getByText("from 20+")), "the all-21 first scan reads from 20+");
  s.expect((await aside.getByText("from 21").count()) === 0, "no 'from 21'");
  s.expect(await visible(aside.getByText('Who ranks for "Roofing contractor"', { exact: true })), "Who ranks uses the pill's casing");
  const ownRow = aside.locator("ol > li", { hasText: "ZZ Verify Roofing" });
  s.expect(await visible(ownRow), "our row shows although 6 competitors rank above it");
  s.expect((await ownRow.innerText()).trim().startsWith("7"), `our row is placed 7th (${(await ownRow.innerText()).replace(/\s+/g, " ")})`);
  s.expect((await aside.locator("ol > li").count()) === 7, `every competitor plus our row (${await aside.locator("ol > li").count()})`);
  let place = await ownRowPlace(aside);
  s.expect(place.scrolls && place.inView && place.atBottom && place.listHeight <= 380,
    `7 rows scroll in about six rows' height, our 7th row pinned at the bottom (${JSON.stringify(place)})`);
  await scrollList(aside, "bottom");
  place = await ownRowPlace(aside);
  s.expect(place.inView && place.index === 6, `scrolled to the end, our row is last and in view (${JSON.stringify(place)})`);
  await scrollList(aside, "top");
  const gapOne = await mapGap(aside);
  s.expect(Math.abs(gapOne.gap) <= 1 && gapOne.map >= 560, `map fills its column, no gap (${JSON.stringify(gapOne)})`);
  s.expect((await s.page.getByText("Loading...", { exact: true }).count()) === 0, "no Loading... text in the map area");
  const next = new Date(recentMs + 30 * DAY).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  s.expect(await visible(aside.getByText(`Checked every month · next ${next}`)), `next scan text says ${next}`);
  s.expect(await visible(aside.getByRole("button", { name: "Scan now" })), "Scan now is a link on the next scan line (latest scan 2 days old)");
  s.expect(await visible(aside.getByRole("button", { name: "Change business" })), "Change business is on the same line");
  s.expect((await aside.getByText("Map for").count()) === 0, "no 'Map for' sentence");
  const scanBox = await aside.getByRole("button", { name: "Scan now" }).boundingBox();
  s.expect(scanBox && scanBox.width < 120, `Scan now is a quiet text link, not a full-width button (width ${scanBox?.width})`);
  s.expect(await visible(s.page.getByRole("list", { name: "Map colours" })), "legend shows");
  s.expect((await s.page.getByText("Checked every week").count()) === 0, "no weekly copy");

  s.step("rankings: Customers from Google, daily fallback against the first scan");
  const customers = s.page.locator("div", { has: s.page.getByRole("heading", { name: "Customers from Google" }) }).last();
  s.expect(await visible(customers), "Customers from Google shows");
  const before = dailyTotals(firstMs);
  const after = dailyTotals(recentMs);
  const ctext = (await customers.innerText()).replace(/\s+/g, " ");
  s.expect(ctext.includes(fmt(before.all)) && ctext.includes(fmt(after.all)),
    `customer actions ${before.all} -> ${after.all} from the daily series (${ctext})`);
  // The subtitle names the two scan dates as the date picker shows them.
  const pickerDate = async (index) =>
    (await s.page.getByLabel("Date", { exact: true }).locator(`option[value="${index}"]`).innerText()).split(" · ")[0].trim();
  const startDate = await pickerDate(0);
  const latestDate = await pickerDate(2);
  const subtitle = `The month before ${startDate} compared with the month before ${latestDate}`;
  s.expect(await visible(customers.getByText(subtitle, { exact: true })), `subtitle names both scans: "${subtitle}"`);
  s.expect((await s.page.getByText("The 28 days before each scan").count()) === 0, "old 28 days subtitle is gone");
  await s.shot("rankings-default");

  s.step("rankings: Compare with an earlier scan, two maps, saved totals");
  await s.page.getByLabel("Compare with").selectOption("1");
  s.expect(await visible(s.page.getByLabel("Earlier date")), "earlier map has its date picker");
  s.expect(await visible(s.page.getByLabel("Later date")), "later map has its date picker");
  s.expect((await s.page.getByLabel("Earlier date").inputValue()) === "1", "earlier scan is on the left");
  s.expect(await visible(aside.getByText(`from ${gridAverage(8)}`)), `KPI compares with the 10-day scan (${gridAverage(8)})`);
  const saved = (await customers.innerText()).replace(/\s+/g, " ");
  s.expect(/28\s*→\s*40/.test(saved), `customer actions 28 -> 40 from saved totals (${saved})`);
  s.expect(/Calls\s*9\s*→\s*12/.test(saved), `calls 9 -> 12 from saved totals`);
  s.expect(/Customer actions\s*28\s*→\s*40\s*\+43%/.test(saved), "28 -> 40 carries a percent (earlier value 20 or more)");
  s.expect(/Calls\s*9\s*→\s*12\s*Website/.test(saved) && /Direction requests\s*5\s*→\s*7\s*$/.test(saved),
    "small counts show no percent (9 -> 12, 5 -> 7)");
  const tenDayDate = (await s.page.getByLabel("Earlier date").locator('option[value="1"]').innerText()).trim();
  const compareSubtitle = `The month before ${tenDayDate} compared with the month before ${latestDate}`;
  s.expect(await visible(customers.getByText(compareSubtitle, { exact: true })), `compare subtitle: "${compareSubtitle}"`);
  const gapTwo = await mapGap(aside);
  s.expect(Math.abs(gapTwo.gap) <= 1, `two maps fill the column too, no gap (${JSON.stringify(gapTwo)})`);
  await s.shot("rankings-compare");
  await s.page.getByLabel("Earlier date").selectOption("-1");
  s.expect((await s.page.getByLabel("Earlier date").count()) === 0, "Stop comparing returns to one map");

  s.step("rankings: switch keyword");
  await emPill.click();
  s.expect((await emPill.getAttribute("aria-pressed")) === "true", "emergency keyword selected");
  s.expect(await visible(aside.getByText('Who ranks for "emergency roof repair"')), "Who ranks follows the keyword");
  s.expect(await visible(aside.getByText(`from ${gridAverage(10)}`)), `KPI compares with the emergency first scan (${gridAverage(10)})`);
  s.expect(await visible(aside.getByText("Scanned today")), "a keyword scanned 12 hours ago reads Scanned today");
  s.expect((await aside.getByRole("button", { name: "Scan now" }).count()) === 0, "no Scan now while the backend would skip the scan");
  place = await ownRowPlace(aside);
  s.expect(place.rows === 11 && place.label === "11+", `10 competitors above us: 11 rows, our row reads 11+ (${JSON.stringify(place)})`);
  s.expect(place.scrolls && place.inView && place.atBottom, `our 11th row is pinned in view at the bottom (${JSON.stringify(place)})`);
  await s.shot("rankings-emergency");
  await aside.locator("ol").first().evaluate((list) => {
    list.scrollTop = Math.round(list.scrollHeight / 3);
  });
  await s.page.waitForTimeout(150);
  place = await ownRowPlace(aside);
  s.expect(place.inView && place.atBottom, `scrolled part way, our row stays pinned in view (${JSON.stringify(place)})`);
  await scrollList(aside, "bottom");
  place = await ownRowPlace(aside);
  s.expect(place.inView && place.index === 10, `scrolled to the end, our row is last and in view (${JSON.stringify(place)})`);
  await s.shot("rankings-emergency-scrolled");

  s.step("rankings: older scan, our row in its place among the competitors");
  await s.page.getByLabel("Date", { exact: true }).selectOption("0");
  await s.page.waitForTimeout(300);
  place = await ownRowPlace(aside);
  s.expect(place.index === 3 && place.label === "4" && place.inView && !place.atBottom,
    `our row is 4th, in place, not pinned (${JSON.stringify(place)})`);
  const rowBg = await aside.locator("ol > li", { hasText: "ZZ Verify Roofing" }).evaluate((li) => getComputedStyle(li).backgroundColor);
  s.expect(rowBg === "rgb(239, 246, 255)", `our row is highlighted (${rowBg})`);
  await s.shot("rankings-emergency-older");
  await s.page.getByLabel("Date", { exact: true }).selectOption("1");

  s.step("rankings: Add keyword from a suggestion");
  await s.page.getByRole("button", { name: "Add keyword" }).click();
  s.expect(await visible(s.page.getByText("People already find this business with")), "suggestions show");
  s.expect((await s.page.getByRole("button", { name: /^"zz verify roofing"/ }).count()) === 0, "brand term is not suggested");
  s.expect((await s.page.getByRole("button", { name: /^"Roofing contractor" 30/ }).count()) === 0, "tracked keyword is not suggested");
  await s.shot("rankings-add-suggestions");
  await s.page.getByRole("button", { name: /^"roof leak repair"/ }).click();
  s.expect(await visible(s.page.getByText('Scanning "roof leak repair"'), 15000), "new keyword shows Scanning until its first scan");
  let stored = await bot();
  const words = (stored.localSeoKeywords || []).map((k) => k.keyword);
  console.log(`[firestore] localSeoKeywords ${JSON.stringify(stored.localSeoKeywords)} runLocalHeatmapKeywords ${JSON.stringify(stored.runLocalHeatmapKeywords)} runLocalHeatmap ${stored.runLocalHeatmap}`);
  s.expect(words.length === 3 && words[2] === "roof leak repair", `localSeoKeywords has 3 entries ending with the new one (${JSON.stringify(words)})`);
  s.expect(stored.localSeoKeywords?.[2]?.source === "suggestion" && Boolean(stored.localSeoKeywords?.[2]?.addedAt), "new entry has source suggestion and addedAt");
  s.expect(JSON.stringify(stored.runLocalHeatmapKeywords) === JSON.stringify(["roof leak repair"]), "runLocalHeatmapKeywords is the new keyword");
  s.expect(stored.runLocalHeatmap === true, "runLocalHeatmap trigger set");
  s.expect((await s.page.getByRole("button", { name: "Add keyword" }).count()) === 0, "Add keyword hides at 3 keywords");
  await s.shot("rankings-added-scanning");

  s.step("rankings: delete the new keyword");
  await s.page.getByRole("button", { name: "Stop tracking roof leak repair" }).click();
  s.expect(await visible(s.page.getByRole("dialog")), "confirm dialog opens");
  await s.page.getByRole("dialog").getByRole("button", { name: "Stop tracking", exact: true }).click();
  await s.page.waitForTimeout(1000);
  stored = await bot();
  s.expect(JSON.stringify((stored.localSeoKeywords || []).map((k) => k.keyword)) === JSON.stringify(["Roofing contractor", "emergency roof repair"]),
    `localSeoKeywords back to 2 (${JSON.stringify((stored.localSeoKeywords || []).map((k) => k.keyword))})`);
  s.expect((await s.page.getByRole("button", { name: /^"roof leak repair"/ }).count()) === 0, "pill is gone");

  // ---- Profile ------------------------------------------------------------
  s.step("profile: card, With updates, health with updates");
  const profileTab = s.page.getByRole("tab", { name: /^Profile/ });
  s.expect((await profileTab.innerText()).includes("3"), `Profile tab counts 3 waiting (${await profileTab.innerText()})`);
  s.expect((await s.page.getByRole("tab", { name: /^Reviews/ }).innerText()).includes("3"), "Reviews tab counts 3 waiting");
  await openTab(s, "Profile", "profile");
  const card = s.page.locator("#local-seo-panel-profile div.rounded-2xl").first();
  s.expect(await visible(card.getByRole("heading", { name: "ZZ Verify Roofing" }), 30000), "Google-style card shows the title");
  await card.locator("img").evaluateAll((imgs) => Promise.all(imgs.map((img) => img.complete || new Promise((done) => { img.onload = done; img.onerror = done; }))));
  const cardImages = await card.locator("img").evaluateAll((imgs) => imgs.map((img) => ({ src: img.getAttribute("src"), w: img.naturalWidth })));
  const logoImg = cardImages.find((img) => img.src === LOGO);
  s.expect(Boolean(logoImg) && logoImg.w > 0, `card shows the logo, loaded (${JSON.stringify(logoImg)})`);
  const logoBeside = await card.getByRole("heading", { name: "ZZ Verify Roofing" }).evaluate((h) => Boolean(h.parentElement.querySelector("img")));
  s.expect(logoBeside, "the logo sits beside the business name");
  s.expect(cardImages.filter((img) => img.src.startsWith("https://picsum.photos/id/10")).length === 4 && cardImages.some((img) => img.src === PHOTO),
    `card shows the 3 photos plus the logo (${cardImages.length} images)`);
  s.expect(await visible(s.page.getByRole("button", { name: "With updates" })), "With updates switch shows");
  s.expect((await card.innerText()).includes("family-run roofer"), "With updates shows the drafted description in the card");
  s.expect((await card.innerText()).includes("Mon 08:00"), "card shows the real hours");
  s.expect(!(await card.innerText()).includes("Closes"), "no hard-coded Open / Closes line");
  s.expect(await visible(s.page.getByText("55%")), "health shows the real score");
  s.expect(await visible(s.page.getByText("80% with the updates below")), "health with ready updates is 80% (+10 +10 +5)");
  await s.shot("profile-with-updates");
  await s.page.getByRole("button", { name: "On Google now" }).click();
  s.expect((await card.innerText()).includes("Roofing in Riverton.") && !(await card.innerText()).includes("family-run roofer"),
    "On Google now shows the live description");
  await s.shot("profile-on-google-now");
  s.expect((await s.page.getByRole("link", { name: /Edit on Google/ }).count()) === 4, "address, phone, hours, website link to Google");

  s.step("profile: one primary button while Update all shows");
  s.expect(await visible(s.page.getByRole("button", { name: "Update all on Google" })), "Update all shows with 3 ready");
  s.expect(await isPrimary(s.page.getByRole("button", { name: "Update all on Google" })), "Update all is the primary button");
  s.expect(!(await isPrimary(s.page.getByRole("button", { name: "Update on Google", exact: true }).first())), "per-row Update on Google is an outline button");

  s.step("profile: Update on Google sends the description draft");
  await s.page.getByRole("button", { name: "Update on Google" }).first().click();
  s.expect(await visible(s.page.getByText("Sent to Google. It can take a while to show.")), "description row says sent");
  const desc = posts.find((p) => p.url.includes("/apply") && p.body.kind === "description");
  s.expect(desc?.body.edited === DESCRIPTION && desc?.body.key === null, `apply body for description (${JSON.stringify(desc?.body)})`);

  s.step("profile: Update all sends services, then categories");
  const updateAll = s.page.getByRole("button", { name: "Update all on Google" });
  s.expect(await visible(updateAll), "Update all shows with 2 left");
  await updateAll.click();
  s.expect(await visible(s.page.getByText("Sent to Google. It can take a while to show.").nth(2), 15000), "all three rows say sent");
  const applies = posts.filter((p) => p.url.includes("/apply")).map((p) => p.body.kind);
  s.expect(JSON.stringify(applies) === JSON.stringify(["description", "services", "categories"]), `apply order (${JSON.stringify(applies)})`);
  const services = posts.find((p) => p.body.kind === "services");
  s.expect(services?.body.edited?.[1]?.displayName === "Storm damage help" && services?.body.edited?.[1]?.serviceTypeId === null, "services body is the editor's payload");
  const categories = posts.find((p) => p.body.kind === "categories");
  s.expect(JSON.stringify(categories?.body.edited) === JSON.stringify(["categories/gcid:gutter_cleaning_service", "categories/gcid:siding_contractor"]), "categories body is the category names");
  s.expect(!(await profileTab.innerText()).match(/\d/), `Profile count cleared (${await profileTab.innerText()})`);
  await s.shot("profile-all-sent");

  // ---- Reviews ------------------------------------------------------------
  s.step("reviews: reply setting writes gbpConnection.reviewReplies");
  await openTab(s, "Reviews", "reviews");
  const setting = s.page.getByLabel("New reviews");
  s.expect(await visible(setting, 15000), "reply setting shows");
  s.expect((await setting.inputValue()) === "ask", "default is Ask me before replying");
  await setting.selectOption("auto_4_5");
  await s.page.waitForTimeout(1000);
  s.expect((await bot()).gbpConnection?.reviewReplies === "auto_4_5", "gbpConnection.reviewReplies = auto_4_5");
  s.expect(await visible(s.page.getByText("also the ones waiting now, at the next refresh", { exact: false })), "auto help says waiting replies post too");
  s.expect(await visible(s.page.getByText("replies with a link, email or phone number, always wait for you", { exact: false })), "auto help says held replies wait");
  s.expect(await visible(s.page.getByText("Replies ready to post")), "replies ready section");
  s.expect(await visible(s.page.getByText("Earlier reviews")), "earlier reviews section");
  await s.shot("reviews-ready");

  s.step("reviews: Edit and Post reply sends the edited text");
  const maria = s.page.locator("li", { hasText: "Maria G." });
  s.expect(await isPrimary(s.page.getByRole("button", { name: "Post all 3" })), "Post all 3 is the primary button");
  s.expect(!(await isPrimary(maria.getByRole("button", { name: "Post reply" }))), "per-row Post reply is an outline button while Post all shows");
  await maria.getByRole("button", { name: "Edit" }).click();
  const edited = "Thank you, Maria! Two days and a clean yard, that is the goal every time.";
  await s.page.getByLabel("Reply to Maria G.").fill(edited);
  await maria.getByRole("button", { name: "Post reply" }).click();
  s.expect(await visible(s.page.getByText("Reply to Maria G. posted.", { exact: false })), "Maria's row says posted");
  const mariaPost = posts.find((p) => p.body.kind === "review" && p.body.key === "r3");
  s.expect(mariaPost?.body.edited === edited, `apply sent the edited reply (${JSON.stringify(mariaPost?.body)})`);

  s.step("reviews: Post all posts the other two");
  const postAll = s.page.getByRole("button", { name: "Post all 2" });
  s.expect(await visible(postAll), "Post all 2 shows");
  await postAll.click();
  s.expect(await visible(s.page.getByText("Reply to Dana P. posted.", { exact: false }), 15000), "Post all finished");
  const reviewKeys = posts.filter((p) => p.body.kind === "review").map((p) => p.body.key);
  s.expect(JSON.stringify(reviewKeys) === JSON.stringify(["r3", "r4", "r5"]), `review applies r3, r4, r5 (${JSON.stringify(reviewKeys)})`);
  s.expect(posts.find((p) => p.body.key === "r4")?.body.edited === DRAFTS.reviews.r4.proposed, "Post all sends the draft text");
  await s.shot("reviews-posted");

  // ---- Posts --------------------------------------------------------------
  s.step("posts: auto-post switch writes gbpConnection.gbpAutoPost");
  await openTab(s, "Posts", "posts");
  const toggle = s.page.getByRole("switch", { name: "Post every new article to Google" });
  s.expect(await visible(toggle, 15000), "switch shows");
  s.expect((await toggle.getAttribute("aria-checked")) === "true", "switch is on as seeded");
  s.expect(await visible(s.page.getByText("On. 1 posted this month.")), "posted this month count");
  s.expect(await visible(s.page.getByText("How Much Does Roof Repair Cost?")), "posted list shows the posted article");
  s.expect((await s.page.getByText("Coming up").count()) === 0, "no upcoming queue");
  const failedRow = s.page.locator("li", { hasText: "The Complete Gutter Cleaning Checklist" });
  s.expect(await visible(failedRow.getByText("Not posted: Google access was lost then. It is back, so new articles post again.")),
    "failed post says why; connected again, so no fix offered");
  s.expect((await failedRow.getByRole("button", { name: "Reconnect" }).count()) === 0, "no Reconnect while connected");
  const postedRow = s.page.locator("li", { hasText: "How Much Does Roof Repair Cost?" });
  const thumb = postedRow.locator("img");
  s.expect((await thumb.count()) === 1 && (await thumb.getAttribute("src")) === HEADER_IMAGE, "posted article shows its header image as the thumbnail");
  const thumbWidth = await thumb.evaluate((img) =>
    img.complete ? img.naturalWidth : new Promise((done) => { img.onload = () => done(img.naturalWidth); img.onerror = () => done(0); }));
  s.expect(thumbWidth > 0, `the thumbnail loaded (naturalWidth ${thumbWidth})`);
  s.expect((await failedRow.locator("img").count()) === 0 && (await failedRow.locator("svg").count()) >= 1, "a post without a header image keeps the icon");
  await s.shot("posts-on");
  fsSet(`bots/${BOT}`, { gbpConnection: { status: "needs_reconnection" } });
  s.expect(await visible(failedRow.getByRole("button", { name: "Reconnect" }), 15000), "access lost now: Reconnect shows on the failed post");
  await s.shot("posts-reconnect");
  await failedRow.getByRole("button", { name: "Reconnect" }).click();
  s.expect(await visible(s.page.getByRole("dialog", { name: /Google Business Profile/ })), "Reconnect opens the Google Business Profile settings");
  await s.page.keyboard.press("Escape");
  fsSet(`bots/${BOT}`, { gbpConnection: { status: "connected" } });
  for (let i = 0; i < 40 && !(await toggle.isEnabled()); i += 1) await s.page.waitForTimeout(250);
  s.expect(await toggle.isEnabled(), "switch is usable again once connected");
  await toggle.click();
  await s.page.waitForTimeout(1000);
  s.expect((await bot()).gbpConnection?.gbpAutoPost === false, "gbpConnection.gbpAutoPost = false");
  s.expect(await visible(s.page.getByText("Off. Articles go to the website only.")), "copy follows the switch");
  await toggle.click();
  await s.page.waitForTimeout(1000);
  s.expect((await bot()).gbpConnection?.gbpAutoPost === true, "switch back on writes true");

  // ---- Listings -----------------------------------------------------------
  s.step("listings: directories, Bing note, reply box");
  await openTab(s, "Listings", "listings");
  s.expect(await visible(s.page.getByText("1 of 6"), 15000), "live count 1 of 6");
  const hotfrog = s.page.locator("li", { hasText: "Hotfrog" });
  s.expect((await hotfrog.getByRole("link", { name: "Live" }).getAttribute("href")) === "https://www.hotfrog.com/company/zz-verify-roofing", "Hotfrog links to its live listing");
  s.expect(await visible(s.page.getByText("Bing needs a code sent to the business phone.", { exact: false })), "Bing note shows");
  const noteBg = await s.page.getByText("Bing needs a code sent to the business phone.", { exact: false }).first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  s.expect(noteBg === "rgb(248, 250, 252)", `team note box is neutral grey, not yellow (${noteBg})`);
  s.expect((await s.page.locator("li", { hasText: "Bing" }).getByText("Needs attention").count()) === 1, "Bing keeps its Needs attention label");
  s.expect((await s.page.getByText(/Yelp|Apple Maps|Yellow Pages|Nextdoor/).count()) === 0, "no mock directory names");
  s.expect((await s.page.getByText("Synup").count()) === 0, "no Synup name");
  const directoriesY = (await s.page.getByRole("heading", { name: "Directories" }).boundingBox())?.y ?? -1;
  const replyY = (await s.page.getByRole("heading", { name: "Reply to our team" }).boundingBox())?.y ?? -1;
  s.expect(directoriesY > 0 && replyY > directoriesY, `reply box sits below the directory list (directories ${directoriesY}, reply ${replyY})`);
  await s.shot("listings");
  const replyText = "Someone can take the Bing call on weekdays after 10am.";
  await s.page.getByLabel("Reply to our team").fill(replyText);
  await s.page.getByRole("button", { name: "Send reply" }).click();
  s.expect(await visible(s.page.getByText("Sent. Our team updates the listings when they have read it.")), "reply confirmed");
  await s.page.waitForTimeout(500);
  s.expect((await bot()).directoryListings?.agencyReply?.text === replyText, "directoryListings.agencyReply.text saved");
  await s.shot("listings-replied");

  // ---- Error state ---------------------------------------------------------
  s.step("profile: /gbp/insights fails, one error with Try again");
  failInsights = true;
  await s.goto(`/seo/maps?bot_id=${BOT}&tab=profile`);
  const failure = s.page.getByRole("alert").filter({ hasText: "The Google profile data could not be loaded." });
  s.expect(await visible(failure, 60000), "the error shows");
  s.expect(await visible(failure.getByRole("button", { name: "Try again" })), "with Try again");
  s.expect((await s.page.getByText("Synced from Google").count()) === 0, "no Synced from Google under the error");
  s.expect((await s.page.getByText("Profile health shows after the next profile refresh.").count()) === 0, "no health filler under the error");
  await s.shot("profile-error");
  failInsights = false;
  await failure.getByRole("button", { name: "Try again" }).click();
  s.expect(await visible(s.page.locator("#local-seo-panel-profile div.rounded-2xl").first().getByRole("heading", { name: "ZZ Verify Roofing" }), 30000),
    "Try again loads the Profile tab");
  s.expect((await s.page.getByText("The Google profile data could not be loaded.").count()) === 0, "error is gone after Try again");

  // ---- Mobile -------------------------------------------------------------
  s.step("rankings at 375 px");
  await s.page.setViewportSize({ width: 375, height: 812 });
  await s.goto(`/seo/maps?bot_id=${BOT}&tab=rankings`);
  s.expect(await visible(s.page.getByRole("button", { name: /^"Roofing contractor"/ }), 60000), "pills show on mobile");
  const width = await s.page.evaluate(() => document.documentElement.scrollWidth);
  s.expect(width <= 376, `no horizontal page scroll at 375 px (scrollWidth ${width})`);
  const mobileMap = await s.page.locator("aside").evaluate((el) => Math.round(el.previousElementSibling.getBoundingClientRect().height));
  s.expect(mobileMap === 420, `phone keeps the 420 px map above the column (${mobileMap})`);
  await s.shot("rankings-mobile");
  await s.page.locator("aside").scrollIntoViewIfNeeded();
  await s.shot("rankings-mobile-who-ranks");
  await s.goto(`/seo/maps?bot_id=${BOT}&tab=posts`);
  s.expect(await visible(s.page.locator("#local-seo-panel-posts li img"), 60000), "posts thumbnail shows on mobile");
  const postsWidth = await s.page.evaluate(() => document.documentElement.scrollWidth);
  s.expect(postsWidth <= 376, `no horizontal scroll on Posts at 375 px (scrollWidth ${postsWidth})`);
  await s.shot("posts-mobile");
  await s.goto(`/seo/maps?bot_id=${BOT}&tab=profile`);
  s.expect(await visible(s.page.locator(`#local-seo-panel-profile img[src="${LOGO}"]`), 60000), "logo shows on mobile");
  await s.shot("profile-mobile");
  await s.page.setViewportSize({ width: 1440, height: 900 });
}

module.exports = { run };
