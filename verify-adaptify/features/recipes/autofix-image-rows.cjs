// autofix-image-rows: an image shared by several pages is one review row with
// a readable name and "Used on N pages"; ticking it covers every
// page, and editing its text writes every page. Needs the base seed; runs its
// own seed (seeds/autofix-image-rows.py).

const path = require("path");
const { execFileSync } = require("child_process");

const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");
const PY = path.join(WORK, "article-writer-cloud-repo", "venv", "Scripts", "python.exe");
const SEED = path.join(__dirname, "..", "seeds", "autofix-image-rows.py");
const BOT = "local-test-bot-001";
const NEW_TEXT = "Light blue buttercream frosting swirled on a cake.";

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

async function run(s) {
  s.step("seed: 12 pages sharing four images");
  console.log(execFileSync(PY, [SEED], { encoding: "utf8", env: { ...process.env, PYTHONWARNINGS: "ignore" } }).trim());

  s.step("open the review list and the image group");
  await s.goto(`/seo/technical?bot_id=${BOT}`);
  s.expect(await visible(s.page.getByText("Technical SEO Fixes"), 120000), "Auto-Fix card loaded");
  await s.page.getByRole("button", { name: /Review \d+ fixes|Review fixes|Manage fixes/ }).first().click();
  const group = s.page.getByRole("button", { name: /Image descriptions/ });
  s.expect(await visible(group, 30000), "Image descriptions group shown");
  await group.first().click();
  const blueRow = s.page.getByText("220404_CL_Magnolia_07_IcingMacros_620", { exact: true });
  s.expect(await visible(blueRow, 15000), "row names the image '220404_CL_Magnolia_07_IcingMacros_620'");
  s.expect((await blueRow.count()) === 1, `the blue image is one row (got ${await blueRow.count()})`);
  s.expect(await visible(s.page.getByText("Used on 12 pages"), 5000), "row reads 'Used on 12 pages'");
  s.expect(await visible(s.page.getByText("Used on 7 pages"), 5000), "pudding row reads 'Used on 7 pages'");
  s.expect(await visible(s.page.getByText("img_2882", { exact: true }), 5000), "unique image named 'img_2882'");
  await s.shot("image-rows");

  s.step("ticking the shared row selects all 12 page fixes");
  await s.page.getByRole("checkbox", { name: /Include 220404_CL_Magnolia_07_IcingMacros_620 on 12 pages/ }).first().click();
  s.expect(await visible(s.page.getByText(/12 of \d+ will apply/), 10000), "group summary counts 12 fixes");
  await s.shot("shared-row-ticked");

  s.step("editing the shared row writes the text to every page");
  await s.page.getByRole("button", { name: /Edit Adaptify suggestion for 220404_CL_Magnolia_07_IcingMacros_620 on 12 pages/ })
    .first().click();
  s.expect(await visible(s.page.getByText("Changes this image on all 12 pages"), 10000), "modal says it changes all 12 pages");
  const box = s.page.getByRole("dialog").getByRole("textbox").first();
  await box.fill(NEW_TEXT);
  await s.shot("edit-modal");
  await s.page.getByRole("button", { name: "Save", exact: true }).click();
  await s.page.waitForTimeout(3000);
  let written = 0;
  for (let i = 0; i < 12; i++) {
    const page = await s.firestore(`bots/${BOT}/sitePages/p${String(i).padStart(2, "0")}`);
    const blue = (page?.fixes?.altTexts || []).find((e) => String(e.imgSrc).includes("IcingMacros_620"));
    if (blue?.proposedValue === NEW_TEXT) written += 1;
  }
  s.expect(written === 12, `all 12 pages hold the edited text (got ${written})`);
  await s.shot("after-edit");
}

module.exports = { run };
