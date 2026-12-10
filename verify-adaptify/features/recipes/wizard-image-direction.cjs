// wizard-image-direction: the setup wizard brand step shows the site's style
// references on the AI-generated card, offers them in the image settings
// modal, and takes a "What should change?" note that the backend rewrites
// into the image instructions.
//
// WID_PHASE=refs (default): seed with --refs. Card thumbnails, modal section,
//   an unchanged note, then a changed note. Needs vendor group llm.
// WID_PHASE=none: seed without --refs. Card shows "Add style references".
// WID_PHASE=shots: seed with --refs. Card shots at 1440, 1280 and 375 only.
// WID_PHASE=cap: seed with --count 3. The note box is replaced by the cap line.

const BOT = "demo_site";
const PHASE = process.env.WID_PHASE || "refs";
const NOTE_WAIT = 120000;

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

async function waitForBot(s, predicate, timeout = NOTE_WAIT) {
  const end = Date.now() + timeout;
  let bot = null;
  while (Date.now() < end) {
    bot = await s.firestore(`bots/${BOT}`);
    if (bot && predicate(bot)) return bot;
    await new Promise((r) => setTimeout(r, 3000));
  }
  return bot;
}

const preview = (bot) => bot?.setupWizard?.articlePreview || {};

async function openBrandStep(s) {
  const page = s.page;
  await page.goto(`${new URL(page.url()).origin}/seo/dashboard?bot_id=${BOT}`);
  const cont = page.getByRole("button", { name: /Continue setup|Resume/ });
  s.expect(await visible(cont, 60000), "setup card offers Continue setup");
  await cont.first().click();
  const heading = page.getByText("Review brand assets and article images");
  s.expect(await visible(heading, 30000), "wizard opens at the brand step");
  s.expect(await visible(page.getByRole("button", { name: "Example 1" }), 30000), "three example images are shown");
}

async function shotAt(s, width, height, name, anchor) {
  await s.page.setViewportSize({ width, height });
  await s.page.waitForTimeout(600);
  // The card and note box sit below the fold: bring them into view.
  if (anchor) await anchor.first().scrollIntoViewIfNeeded().catch(() => {});
  await s.page.waitForTimeout(400);
  await s.shot(name);
}

async function run(s) {
  const page = s.page;
  s.step(`wid-open (${PHASE}): open the site and continue setup to the brand step`);
  await openBrandStep(s);

  if (PHASE === "none") {
    s.step("wid-none: a site without references sees 'Add style references' on the card");
    s.expect(await visible(page.getByText("Add style references", { exact: true })), "'Add style references' is on the card");
    s.expect((await page.getByText("Style references", { exact: true }).count()) === 0, "no thumbnail row");
    await shotAt(s, 1440, 900, "none-1440", page.getByText("Add style references", { exact: true }));
    return;
  }

  if (PHASE === "cap") {
    s.step("wid-cap: with no updates left the note box is replaced by the cap line");
    s.expect(
      await visible(page.getByText("You've used all example updates. Your changes still apply to your articles.")),
      "cap line is shown"
    );
    s.expect((await page.getByLabel("What should change?").count()) === 0, "note box is absent");
    await shotAt(s, 1440, 900, "cap-1440", page.getByText("You've used all example updates. Your changes still apply to your articles."));
    return;
  }

  s.step("wid-card: the card shows the two saved style references; the note box is under it");
  s.expect(await visible(page.getByText("Style references", { exact: true })), "'Style references' row is on the card");
  const thumbs = await page.locator("img.h-8.w-12").count();
  s.expect(thumbs === 2, `two reference thumbnails (${thumbs})`);
  s.expect(await visible(page.getByLabel("What should change?")), "'What should change?' input is shown");
  const update = page.getByRole("button", { name: "Update examples" });
  s.expect(await update.isDisabled(), "'Update examples' is disabled while the note is empty");
  await shotAt(s, 1440, 900, "brand-1440", page.getByLabel("What should change?"));
  await shotAt(s, 1280, 800, "brand-1280", page.getByLabel("What should change?"));
  await shotAt(s, 375, 812, "brand-375", page.getByLabel("What should change?"));
  await page.setViewportSize({ width: 1440, height: 900 });
  if (PHASE === "shots") return; // card shots only, no paid note calls

  s.step("wid-modal: the AI-generated settings modal has Brand Style References with the 2 saved");
  await page.getByRole("button", { name: /AI-generated/ }).first().click();
  const modal = page.getByRole("dialog");
  s.expect(await visible(modal.getByText("Brand Style References")), "modal shows Brand Style References");
  s.expect(await visible(modal.getByText("2 of 3")), "modal counts 2 of 3 references");
  await s.shot("modal-refs");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(500);

  s.step("wid-note-unchanged: a note the instructions already cover reports unchanged and starts no run");
  const before = await s.firestore(`bots/${BOT}`);
  await page.getByLabel("What should change?").fill("Keep the clean photographic style with real technicians at work");
  await update.click();
  const afterSame = await waitForBot(s, (b) => preview(b).imagesNoteResult || preview(b).imagesNoteError);
  const resSame = preview(afterSame).imagesNoteResult || {};
  s.expect(resSame.changed === false, `imagesNoteResult.changed is false (${JSON.stringify(preview(afterSame).imagesNoteResult || preview(afterSame).imagesNoteError)})`);
  s.expect(afterSame.customImagePrompt === before.customImagePrompt, "customImagePrompt unchanged");
  s.expect(
    await visible(page.getByText("Your image instructions already cover that. Try a different note.")),
    "the step says the instructions already cover it"
  );
  s.expect((preview(afterSame).imagesRegenerateCount || 0) === 0, "no update used");
  await s.shot("note-unchanged");

  s.step("wid-note-changed: a new note rewrites the instructions and starts one example run");
  await page.getByLabel("What should change?").fill("No people. Show the HVAC equipment up close.");
  await update.click();
  const firstId = resSame.requestId;
  const afterNew = await waitForBot(
    s,
    (b) => (preview(b).imagesNoteResult || {}).requestId && preview(b).imagesNoteResult.requestId !== firstId
  );
  const resNew = preview(afterNew).imagesNoteResult || {};
  s.expect(resNew.changed === true, `imagesNoteResult.changed is true (${JSON.stringify(resNew)})`);
  s.expect(afterNew.customImagePrompt !== before.customImagePrompt, `customImagePrompt rewritten: "${afterNew.customImagePrompt}"`);
  s.expect(preview(afterNew).imagesNoteServedId === resNew.requestId, "imagesNoteServedId matches the request");
  const claimed = await waitForBot(s, (b) => (preview(b).imagesRegenerateCount || 0) >= 1, 60000);
  s.expect((preview(claimed).imagesRegenerateCount || 0) === 1, `one example update used (${preview(claimed).imagesRegenerateCount})`);
  await s.shot("note-changed-updating");
  s.expect(await visible(page.getByText("Updating examples")), "'Updating examples' shows while the new set is made");
}

module.exports = { run };
