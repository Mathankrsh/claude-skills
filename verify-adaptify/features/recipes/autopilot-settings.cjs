// autopilot-settings: cadence, approval, disable/enable confirm, GEO switch,
// and the /train_bot reschedule reaction. Needs seeds/autopilot-settings.py and
// zz-verify-autopilot left out of -TestBotIds.

const BOT = "zz-verify-autopilot";
const PATH = `bots/${BOT}`;

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

// Poll the emulator until pick(doc) satisfies ok, or time runs out.
async function waitDoc(s, ok, timeoutMs = 20000) {
  const end = Date.now() + timeoutMs;
  let doc = null;
  while (Date.now() < end) {
    doc = await s.firestore(PATH);
    if (doc && ok(doc)) return doc;
    await new Promise((r) => setTimeout(r, 500));
  }
  return doc;
}

const approval = (d) => (d && d.publishParams ? d.publishParams.approvalRequiredAgency : undefined);

async function run(s) {
  const page = s.page;
  const select = page.getByLabel("Automatically Publish Content:");

  s.step("open /seo/settings/autopilot for the seeded bot");
  const seeded = await s.firestore(PATH);
  s.expect(seeded && seeded.autoPublishEvery === 5, `seed: autoPublishEvery == 5 (got ${seeded && seeded.autoPublishEvery})`);
  await s.goto(`/seo/settings/autopilot?bot_id=${BOT}`);
  s.expect(await visible(page.getByText("Automated SEO + GEO Content")), "'Automated SEO + GEO Content' is visible");
  s.expect(await visible(page.getByText("Select SEO Content Frequency:")), "label 'Select SEO Content Frequency:' is visible");
  s.expect(await visible(page.getByText("Weekly:", { exact: true })), "description 'Weekly:' is visible");
  s.expect((await select.inputValue()) === "automatic", "approval select is 'automatic'");
  s.expect(await visible(page.getByRole("heading", { name: "Include GEO in Content Calendar" })), "GEO heading is visible");
  await s.shot("autopilot-weekly");

  s.step("ap-cadence + ap-reschedule: click Daily");
  const before = await s.firestore(PATH);
  const beforeResched = before ? before.lastRescheduledAt || null : null;
  await page.getByText("Daily", { exact: true }).click();
  let doc = await waitDoc(s, (d) => d.autoPublishEvery === 1);
  s.expect(doc && doc.autoPublishEvery === 1, `autoPublishEvery == 1 (got ${doc && doc.autoPublishEvery})`);
  s.expect(await visible(page.getByText("Daily:", { exact: true })), "description 'Daily:' is visible");
  doc = await waitDoc(s, (d) => !!d.lastRescheduledAt && d.lastRescheduledAt !== beforeResched && !d.isRescheduling, 90000);
  s.expect(
    doc && !!doc.lastRescheduledAt && doc.lastRescheduledAt !== beforeResched,
    `lastRescheduledAt changed by /train_bot reschedule (before=${beforeResched}, after=${doc && doc.lastRescheduledAt})`,
  );
  s.expect(doc && doc.isRescheduling === undefined, "isRescheduling cleared after reschedule");
  await s.shot("autopilot-daily");

  s.step("ap-approval: switch to manual approval, then back");
  await select.selectOption("manual");
  doc = await waitDoc(s, (d) => approval(d) === true);
  s.expect(approval(doc) === true, `publishParams.approvalRequiredAgency == true (got ${approval(doc)})`);
  s.expect(await visible(page.getByText("Manual review requires more effort", { exact: false })), "manual review warning is visible");
  await s.shot("autopilot-manual");
  await select.selectOption("automatic");
  doc = await waitDoc(s, (d) => approval(d) === false);
  s.expect(approval(doc) === false, `publishParams.approvalRequiredAgency == false (got ${approval(doc)})`);

  s.step("ap-cadence: click Disabled");
  await page.getByText("Disabled", { exact: true }).click();
  doc = await waitDoc(s, (d) => d.autoPublishEvery === false && approval(d) === true);
  s.expect(doc && doc.autoPublishEvery === false, `autoPublishEvery == false (got ${doc && doc.autoPublishEvery})`);
  s.expect(approval(doc) === true, `disable forces approvalRequiredAgency == true (got ${approval(doc)})`);
  s.expect(await visible(page.getByText("Enable automated content above to choose how articles are published.")), "disabled hint is visible");
  s.expect((await page.getByRole("heading", { name: "Include GEO in Content Calendar" }).count()) === 0, "GEO heading hidden while disabled");
  await s.shot("autopilot-disabled");

  s.step("ap-enable-confirm: click Weekly, confirm automated publishing");
  await page.getByText("Weekly", { exact: true }).click();
  s.expect(await visible(page.getByRole("heading", { name: "Enable Automated Publishing?" })), "dialog 'Enable Automated Publishing?' is visible");
  await s.shot("enable-confirm");
  await page.getByRole("button", { name: /Use Automated Publishing/ }).click();
  doc = await waitDoc(s, (d) => d.autoPublishEvery === 5 && approval(d) === false);
  s.expect(doc && doc.autoPublishEvery === 5, `autoPublishEvery == 5 (got ${doc && doc.autoPublishEvery})`);
  s.expect(approval(doc) === false, `approvalRequiredAgency == false after 'Use Automated Publishing' (got ${approval(doc)})`);
  s.expect(await visible(page.getByText("Weekly:", { exact: true })), "description 'Weekly:' is visible again");
  await s.shot("autopilot-weekly-again");

  s.step("ap-geo: turn GEO articles off");
  const geoHeading = page.getByRole("heading", { name: "Include GEO in Content Calendar" });
  s.expect(await visible(geoHeading), "GEO heading is back");
  const boxes = page.getByRole("checkbox");
  s.expect((await boxes.count()) === 1, `exactly one checkbox on the page (got ${await boxes.count()})`);
  // The input is sr-only behind a styled track; a dispatched click fires React's onChange.
  await boxes.first().dispatchEvent("click");
  doc = await waitDoc(s, (d) => d.autoPilotSettings && d.autoPilotSettings.autoCreateGeoArticles === false);
  s.expect(
    doc && doc.autoPilotSettings && doc.autoPilotSettings.autoCreateGeoArticles === false,
    "autoPilotSettings.autoCreateGeoArticles == false",
  );
  await s.shot("geo-off");
}

module.exports = { run };
