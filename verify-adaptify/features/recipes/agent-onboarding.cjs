// agent-onboarding: flagged Start opens the setup agent full width, its card
// opens the wizard, the wizard hands back before the pick, the agent runs the
// brief and saves it, and the card then offers the first article.
// Needs the base seed plus seeds/agent-onboarding.py, vendor group anthropic.

const BOT = "zz-verify-onboarding-bot";
const AGENT_WAIT = 150000;

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

async function waitForBot(s, predicate, timeout = AGENT_WAIT) {
  const end = Date.now() + timeout;
  let bot = null;
  while (Date.now() < end) {
    bot = await s.firestore(`bots/${BOT}`);
    if (bot && predicate(bot)) return bot;
    await new Promise((r) => setTimeout(r, 3000));
  }
  return bot;
}

async function send(page, text) {
  const box = page.locator("#product-sidebar-prompt");
  await box.first().click();
  await box.first().fill(text);
  await box.first().press("Enter");
}

async function run(s) {
  const page = s.page;

  s.step("ao-open: open the onboarding site's dashboard");
  await page.goto(`${new URL(page.url()).origin}/seo/dashboard?bot_id=${BOT}`);
  const startButton = page.getByRole("button", { name: /Set up the client.s website/ });
  s.expect(await visible(startButton, 60000), "setup card button is visible");
  await s.shot("dashboard-before-start");

  s.step("ao-start: click Start; the setup agent opens full width and greets");
  await startButton.first().click();
  const sidebar = page.locator("aside").filter({ has: page.locator("#product-sidebar-prompt") });
  s.expect(await visible(sidebar), "agent sidebar is open");
  const width = await sidebar.first().evaluate((el) => el.getBoundingClientRect().width);
  const viewport = await page.evaluate(() => window.innerWidth);
  s.expect(width >= viewport - 2, `sidebar is full width (${Math.round(width)} of ${viewport}px)`);
  s.expect(
    (await page.getByText("Start setting up this website.").count()) === 0,
    "the hidden kickoff turn is not shown",
  );
  const continueSetup = page.getByRole("button", { name: "Continue setup" });
  s.expect(await visible(continueSetup, AGENT_WAIT), "agent replied with the setup card and 'Continue setup'");
  await s.shot("agent-greeting-card");

  s.step("ao-wizard: the card opens the wizard, which hands back before the pick");
  await continueSetup.first().click();
  const ready = await waitForBot(s, (b) => b.setupWizard?.agentOnboarding?.setupReadyAt);
  s.expect(Boolean(ready?.setupWizard?.agentOnboarding?.setupReadyAt), "setupWizard.agentOnboarding.setupReadyAt was written");
  s.expect(!ready?.setupWizard?.completedAt, "wizard is not completed by the hand-back");
  s.expect(!ready?.setupWizard?.articlePreview?.acceptRequestedAt, "no first article was accepted");
  await page.waitForTimeout(20000);
  await s.shot("agent-brief-start");

  s.step("ao-brief: answer the brief; the agent saves rules and a setting");
  await send(
    page,
    "Our readers are experienced facility managers. Never promise energy savings. " +
      "Never mention competitors by name. We only serve Austin, Texas. Please save these.",
  );
  const saved = await waitForBot(
    s,
    (b) => /Never promise energy savings/i.test(b.customInstruction || ""),
  );
  s.expect(/^Use US English\./.test(saved?.customInstruction || ""), "existing Custom Instruction text was kept");
  s.expect(/Never promise energy savings/i.test(saved?.customInstruction || ""), "brief rule appended to customInstruction");
  await page.waitForTimeout(15000);
  await s.shot("agent-brief-saved");

  s.step("ao-finish: skip the rest; the brief finishes and the card offers the first article");
  await send(page, "That's all for now. Skip the remaining topics and finish the brief.");
  const finished = await waitForBot(s, (b) => b.setupWizard?.agentOnboarding?.briefCompletedAt);
  s.expect(Boolean(finished?.setupWizard?.agentOnboarding?.briefCompletedAt), "briefCompletedAt was written");
  s.expect(
    await visible(page.getByRole("button", { name: "Pick your first article" }), AGENT_WAIT),
    "card offers 'Pick your first article'",
  );
  await s.shot("agent-brief-finished");

  const final = await s.firestore(`bots/${BOT}`);
  s.expect(!final?.setupWizard?.completedAt, "wizard still not completed");
  s.note?.(`customInstruction now: ${JSON.stringify(final?.customInstruction)}`);
  s.note?.(`companyLocations: ${JSON.stringify(final?.companyLocations)}; competitorNoMention: ${JSON.stringify(final?.competitorNoMention)}`);
  console.log("[agent-onboarding] customInstruction:", JSON.stringify(final?.customInstruction));
  console.log("[agent-onboarding] companyLocations:", JSON.stringify(final?.companyLocations), "competitorNoMention:", JSON.stringify(final?.competitorNoMention));
}

module.exports = { run };
