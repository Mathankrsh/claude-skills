// domain-rating-pdf: the PDF report's SEO Performance page fits its fixed A4 box with
// Articles Scheduled, every client stat block and the Domain Rating block.
// Seed: seeds/domain-rating.py (zz-verify-dr-up is the data-rich site).

const fs = require("fs");
const path = require("path");

const BOT = "zz-verify-dr-up";

function outDir() {
  const i = process.argv.indexOf("--out");
  return i > -1 ? process.argv[i + 1] : ".";
}

async function measure(page) {
  return page.evaluate(() => {
    const pages = [...document.querySelectorAll("div")].filter((el) => el.className.includes("h-[297mm]"));
    const perf = pages.find((el) => el.innerText.includes("SEO Performance"));
    if (!perf) return null;
    const top = perf.getBoundingClientRect().top;
    const grid = [...perf.querySelectorAll("div")].find((el) => el.className.includes("grid-cols-2"));
    const blocks = grid ? [...grid.children].map((el) => ({
      text: el.innerText.split("\n")[0],
      bottom: Math.round(el.getBoundingClientRect().bottom - top),
    })) : [];
    // The footer is the absolutely positioned box in the lower half of the page.
    const height = perf.getBoundingClientRect().height;
    const lower = [...perf.querySelectorAll("*")].filter((el) => getComputedStyle(el).position === "absolute"
      && el.getBoundingClientRect().top - top > height / 2 && el.getBoundingClientRect().height > 0);
    const footerTop = lower.length ? Math.round(Math.min(...lower.map((el) => el.getBoundingClientRect().top - top))) : null;
    return {
      pageHeight: Math.round(perf.getBoundingClientRect().height),
      contentBottom: Math.round(Math.max(...[...perf.querySelectorAll("*")].filter((el) => el.getBoundingClientRect().height > 0)
        .map((el) => el.getBoundingClientRect().bottom)) - top),
      gridBottom: grid ? Math.round(grid.getBoundingClientRect().bottom - top) : null,
      footerTop,
      blocks,
    };
  });
}

async function run(s) {
  const page = s.page;
  s.step("pdf-open: open the PDF report for the data-rich site");
  await page.goto(`${new URL(page.url()).origin}/seo/report?bot_id=${BOT}&printing=true&weekly=1`);
  await page.getByText("SEO Performance", { exact: true }).first().waitFor({ state: "visible", timeout: 90000 });
  await page.waitForFunction(() => document.querySelectorAll("[data-print-chart] svg").length >= 6, null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(4000);

  const m = await measure(page);
  s.expect(Boolean(m), "SEO Performance A4 page found");
  if (!m) return;
  fs.writeFileSync(path.join(outDir(), "measure.json"), JSON.stringify(m, null, 2));
  s.step(`pdf-measure: page ${m.pageHeight}px, content bottom ${m.contentBottom}px, grid bottom ${m.gridBottom}px, footer top ${m.footerTop}px`);
  s.expect(m.blocks.some((b) => b.text.startsWith("Domain Rating")), "Domain Rating block is in the PDF grid");
  s.expect(m.blocks.length >= 6, `grid has Articles Scheduled plus the stat blocks (${m.blocks.length})`);
  const limit = m.footerTop || m.pageHeight;
  s.expect(m.gridBottom <= limit, `grid ends above the footer (${m.gridBottom} <= ${limit})`);

  await page.emulateMedia({ media: "print" });
  await page.pdf({ path: path.join(outDir(), "report.pdf"), format: "A4", printBackground: true });
  await page.emulateMedia({ media: "screen" });
  const perfPage = page.locator("div[class*='h-[297mm]']").filter({ hasText: "SEO Performance" }).first();
  await perfPage.screenshot({ path: path.join(outDir(), "pdf-seo-performance-page.png") });
}

module.exports = { run };
