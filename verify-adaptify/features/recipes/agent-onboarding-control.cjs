// agent-onboarding-control: a viewer outside the pilot keeps today's wizard.
// The setup card opens the wizard modal, the header keeps the single bar, the
// pick screen keeps "Create article" and "Finish setup without this article",
// and no agent fields are written.
// Run as the base seed's test@adaptify.dev (not on the pilot list) on a fresh
// seeds/agent-onboarding-single-wizard.py, before the pilot drive. It does not
// click "Create article".

const BOT = "demo_site";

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

  s.step("aoc-open: open the site's dashboard as a non-pilot viewer");
  await page.goto(`${new URL(page.url()).origin}/seo/dashboard?bot_id=${BOT}`);
  const startButton = page.getByRole("button", { name: /Set up the client.s website|Start setup|Continue setup/ });
  s.expect(await visible(startButton, 60000), "setup card button is visible");
  await s.shot("control-dashboard");

  s.step("aoc-start: the setup card opens the wizard modal at the pick");
  await startButton.first().click();
  s.expect(await visible(page.getByRole("dialog")), "setup wizard dialog is open");
  const create = page.getByRole("button", { name: "Create article" });
  s.expect(await visible(create, 60000), "pick screen shows 'Create article'");
  s.expect(
    await visible(page.getByRole("button", { name: "Finish setup without this article" }), 10000),
    "'Finish setup without this article' is shown",
  );
  s.expect(
    (await page.getByRole("button", { name: "Continue to personalization" }).count()) === 0,
    "'Continue to personalization' is absent",
  );
  const progress = page.locator('[aria-label^="Setup progress:"]');
  const label = (await visible(progress, 10000)) ? await progress.first().getAttribute("aria-label") : null;
  s.expect(/^Setup progress: \d+%$/.test(label || ""), `header keeps the single percent bar (${label})`);
  s.expect((await page.getByText(/^\d+ of \d+ done$/).count()) === 0, "no 'N of M done' count");
  await s.shot("control-wizard-pick");

  const sidebar = page.locator("aside").filter({ has: page.locator("#product-sidebar-prompt") });
  if ((await sidebar.count()) > 0) {
    const width = await sidebar.first().evaluate((el) => el.getBoundingClientRect().width);
    s.expect(width <= 421, `sidebar stays a panel (${Math.round(width)}px)`);
  }
  const bot = await s.firestore(`bots/${BOT}`);
  s.expect(!bot?.setupWizard?.agentOnboarding, "no agent onboarding fields were written");
  s.expect(!bot?.setupWizard?.completedAt, "setup not completed");
}

module.exports = { run };
