// local-seo-print-maps: the PDF report's Local SEO page draws each keyword's
// dots on its stored map (print_map), with the map credit line, and keeps the
// plain grid for a keyword without one. Seed: seeds/local-seo-print-maps.py.
// Firebase Storage is a production host, so each print_map URL is served here
// with a Stadia static image of the same view (free on localhost, no key).

const fs = require("fs");
const path = require("path");

const BOT = "zz-verify-ai-answers-bot";
const SERVED = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "seeds", "print-maps.json"), "utf8"));

function outDir() {
  const i = process.argv.indexOf("--out");
  return i > -1 ? process.argv[i + 1] : ".";
}

async function run(s) {
  const page = s.page;
  const origin = new URL(page.url()).origin;
  const fetched = [];
  await page.route("https://firebasestorage.googleapis.com/**", async (route) => {
    const stadia = SERVED[route.request().url()];
    if (!stadia) return route.abort();
    const response = await page.request.get(stadia, { headers: { Referer: `${origin}/`, Origin: origin } });
    fetched.push({ status: response.status(), bytes: (await response.body()).length });
    return route.fulfill({ status: response.status(), contentType: "image/png", body: await response.body() });
  });

  s.step("pdf-open: open the PDF report");
  await page.goto(`${origin}/seo/report?bot_id=${BOT}&printing=true&weekly=1`);
  const section = page.locator("[data-perf-section='local-seo']");
  await section.getByText("Where you show on Google Maps").waitFor({ state: "visible", timeout: 90000 });
  await page.waitForFunction(() => document.querySelector("main")?.dataset.perfExportReady === "true", null, { timeout: 60000 }).catch(() => {});
  const flags = await page.evaluate(() => ({ ...document.querySelector("main")?.dataset }));
  s.step(`pdf-flags: ${JSON.stringify(flags)} fetched=${JSON.stringify(fetched)}`);

  const rows = await section.evaluate((root) =>
    [...root.querySelectorAll("p")]
      .filter((p) => p.textContent.startsWith('"'))
      .map((p) => {
        const row = p.closest(".grid");
        return {
          keyword: p.textContent,
          svgs: row.querySelectorAll("svg[role=img]").length,
          images: [...row.querySelectorAll("svg image")].map((image) => image.getAttribute("href")),
        };
      }),
  );
  fs.writeFileSync(path.join(outDir(), "rows.json"), JSON.stringify({ rows, fetched }, null, 2));
  s.step(`pdf-rows: ${rows.map((r) => `${r.keyword} ${r.images.length}/${r.svgs}`).join(", ")}`);
  const row = (keyword) => rows.find((r) => r.keyword === `"${keyword}"`);
  s.expect(row("electrician")?.images.length === 2, "electrician: start and latest both on the map");
  s.expect(row("emergency electrician")?.images.length === 1, "emergency electrician: its one scan on the map");
  s.expect(row("panel upgrade")?.svgs === 1 && row("panel upgrade")?.images.length === 0, "panel upgrade: plain grid");
  s.expect(fetched.length === 3 && fetched.every((f) => f.status === 200 && f.bytes > 10000), `3 map images served (${JSON.stringify(fetched)})`);
  const loaded = await section.evaluate(async (root) => {
    const hrefs = [...root.querySelectorAll("svg image")].map((image) => image.getAttribute("href"));
    const sizes = await Promise.all(hrefs.map((href) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img.naturalWidth);
      img.onerror = () => resolve(0);
      img.src = href;
    })));
    return sizes;
  });
  s.expect(loaded.length === 3 && loaded.every((w) => w === 1280), `images decode at 1280 px (${loaded})`);
  const credit = section.getByText("Map © Stadia Maps © OpenMapTiles © OpenStreetMap contributors");
  s.expect((await credit.count()) === 1, "credit line shows once");
  const text = await section.innerText();
  s.expect(!/adaptify/i.test(text), "no Adaptify name in the section");

  await page.emulateMedia({ media: "print" });
  await page.pdf({ path: path.join(outDir(), "report.pdf"), format: "A4", printBackground: true });
  await page.emulateMedia({ media: "screen" });
  await section.screenshot({ path: path.join(outDir(), "pdf-local-seo-section.png") });
}

module.exports = { run };
