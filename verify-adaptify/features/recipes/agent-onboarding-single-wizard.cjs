// agent-onboarding-single-wizard: the pilot wizard runs once, through the
// first-article pick. "Continue to personalization" saves the pick and hands
// back to the sidebar agent for the brief; finishing the brief completes setup,
// starts writing in click mode, and opens the article page.
//
// Seed: seeds/agent-onboarding-single-wizard.py on a fresh emulator. Sign in as
// the pilot: DRIVE_EMAIL=mathanbuilds@gmail.com DRIVE_PASSWORD=pilot-local-123
// Needs vendor groups anthropic,openai (the brief is a real agent turn).
//
// AO_PHASE=old: an older pilot site whose brief finished before the pick moved
// into the wizard. Reseed with --old-pilot first. The card offers "Pick your
// first article" and the pick screen keeps "Create article".

const fs = require("fs");
const path = require("path");

const BOT = "demo_site";
const PICK_ID = "kw-pick";
const AGENT_WAIT = 150000;
const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");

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

function backendLog() {
  try {
    const raw = fs.readFileSync(path.join(WORK, "dev", "run", "current.json"), "utf8").replace(/^﻿/, "");
    return fs.readFileSync(path.join(JSON.parse(raw).runDir, "backend.log"), "utf8");
  } catch (e) {
    return `(backend.log unreadable: ${e.message})`;
  }
}

async function waitForLog(pattern, timeout = 60000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    const lines = backendLog().split(/\r?\n/).filter((l) => pattern.test(l));
    if (lines.length) return lines;
    await new Promise((r) => setTimeout(r, 2000));
  }
  return [];
}

async function sidebarText(sidebar) {
  try {
    return await sidebar.first().innerText();
  } catch (_) {
    return "";
  }
}

// Wait until the sidebar text grows and then holds still for 6 seconds.
async function waitForReply(page, sidebar, before, timeout = AGENT_WAIT) {
  const end = Date.now() + timeout;
  let last = before;
  let stableSince = 0;
  while (Date.now() < end) {
    const now = await sidebarText(sidebar);
    if (now.length > before.length + 40) {
      if (now === last) {
        if (!stableSince) stableSince = Date.now();
        if (Date.now() - stableSince > 6000) return now;
      } else {
        stableSince = 0;
      }
    }
    last = now;
    await page.waitForTimeout(1500);
  }
  return null;
}

async function send(page, text) {
  const box = page.locator("#product-sidebar-prompt");
  await box.first().click();
  await box.first().fill(text);
  await box.first().press("Enter");
}

async function openDashboard(s) {
  const page = s.page;
  await page.goto(`${new URL(page.url()).origin}/seo/dashboard?bot_id=${BOT}`);
}

async function pilot(s) {
  const page = s.page;
  const sidebar = page.locator("aside").filter({ has: page.locator("#product-sidebar-prompt") });

  s.step("aosw-open: open the new site's dashboard; the setup chat opens with a short greeting");
  await openDashboard(s);
  s.expect(await visible(sidebar, 60000), "setup chat sidebar is open");
  const continueSetup = page.getByRole("button", { name: "Continue setup" });
  s.expect(await visible(continueSetup, AGENT_WAIT), "agent replied with the setup card and 'Continue setup'");
  s.expect(
    (await page.getByText("Start setting up this website.").count()) === 0,
    "the hidden kickoff turn is not shown",
  );
  await page.waitForTimeout(4000);
  await s.shot("setup-chat-greeting");
  console.log("[aosw] sidebar after greeting:\n" + (await sidebarText(sidebar)).slice(0, 1500));

  s.step("aosw-pick: Continue setup opens the wizard at the pick with segmented progress");
  await continueSetup.first().click();
  const dialog = page.getByRole("dialog");
  s.expect(await visible(dialog), "setup wizard dialog is open");
  const approve = page.getByRole("button", { name: "Continue to personalization" });
  s.expect(await visible(approve, 60000), "pick screen shows 'Continue to personalization'");
  const progress = page.locator('[aria-label^="Setup progress:"]');
  const label = (await visible(progress, 10000)) ? await progress.first().getAttribute("aria-label") : null;
  s.expect(/^Setup progress: \d+ of \d+ done$/.test(label || ""), `wizard header shows segments "N of M done" (${label})`);
  const countText = page.getByText(/^\d+ of \d+ done$/);
  s.expect(await visible(countText, 5000), "count text 'N of M done' is visible in the header");
  const segCount = await progress.first().locator("div.flex > div").count().catch(() => 0);
  s.expect(segCount > 1, `progress has one segment per screen (${segCount} segments)`);
  s.expect((await page.getByRole("button", { name: "Finish setup without this article" }).count()) === 0, "'Finish setup without this article' is absent");
  s.expect((await page.getByRole("button", { name: "Create article" }).count()) === 0, "'Create article' is absent");
  await s.shot("wizard-pick-segments");
  const beforeApprove = await s.firestore(`bots/${BOT}`);
  s.expect(!beforeApprove?.setupWizard?.agentOnboarding?.pickApprovedAt, "pickApprovedAt not written before the click");

  s.step("aosw-approve: Continue to personalization saves the pick, closes the wizard, and the agent starts the brief");
  const textBefore = await sidebarText(sidebar);
  await approve.first().click();
  const approved = await waitForBot(s, (b) => b.setupWizard?.agentOnboarding?.pickApprovedAt, 30000);
  const ao = approved?.setupWizard?.agentOnboarding || {};
  const ap = approved?.setupWizard?.articlePreview || {};
  s.expect(Boolean(ao.pickApprovedAt), `setupWizard.agentOnboarding.pickApprovedAt written (${ao.pickApprovedAt})`);
  s.expect(Boolean(ao.setupReadyAt), `setupWizard.agentOnboarding.setupReadyAt written (${ao.setupReadyAt})`);
  s.expect(Boolean(ap.completedAt), `setupWizard.articlePreview.completedAt written (${ap.completedAt})`);
  s.expect(!ap.acceptRequestedAt, "articlePreview.acceptRequestedAt absent");
  s.expect(!approved?.setupWizard?.completedAt, "setupWizard.completedAt absent");
  let closed = false;
  try {
    await dialog.first().waitFor({ state: "hidden", timeout: 15000 });
    closed = true;
  } catch (_) { /* still open */ }
  s.expect(closed, "the wizard closed");
  const briefText = await waitForReply(page, sidebar, textBefore);
  s.expect(Boolean(briefText), "the sidebar text changed after the approval");
  // The brief must show in the setup chat itself, not a dashboard chat.
  s.expect(
    await visible(sidebar.getByText("Set Up This Website", { exact: true }), 5000),
    "the sidebar still shows the setup chat ('Set Up This Website')",
  );
  s.expect(
    (await sidebar.getByText("Suggestions", { exact: true }).count()) === 0,
    "the sidebar did not switch to the dashboard chat (no 'Suggestions' card)",
  );
  await s.shot("agent-brief-start");
  console.log("[aosw] sidebar after brief start:\n" + (briefText || "").slice(-2500));
  const midway = await s.firestore(`bots/${BOT}`);
  s.expect(!midway?.setupWizard?.completedAt, "setup still not complete while the brief runs");

  s.step("aosw-finish: confirm the brief; setup completes, writing is requested in click mode, the article page opens");
  await send(page, "Looks good, save it.");
  let done = await waitForBot(s, (b) => b.setupWizard?.completedAt);
  if (!done?.setupWizard?.completedAt) {
    await s.shot("agent-after-first-confirm");
    console.log("[aosw] sidebar after first confirm:\n" + (await sidebarText(sidebar)).slice(-2000));
    s.step("aosw-finish-retry: the agent did not finish on the first message; one follow-up");
    await send(page, "Yes, finish the brief now.");
    done = await waitForBot(s, (b) => b.setupWizard?.completedAt);
  }
  const sw = done?.setupWizard || {};
  s.expect(Boolean(sw.completedAt), `setupWizard.completedAt written (${sw.completedAt})`);
  s.expect(Boolean(sw.articlePreview?.acceptRequestedAt), `articlePreview.acceptRequestedAt written (${sw.articlePreview?.acceptRequestedAt})`);
  s.expect(Boolean(sw.agentOnboarding?.briefCompletedAt), `agentOnboarding.briefCompletedAt written (${sw.agentOnboarding?.briefCompletedAt})`);
  let navigated = false;
  try {
    await page.waitForURL((u) => u.pathname.startsWith("/seo/article") && u.searchParams.get("keyword_id") === PICK_ID, { timeout: 30000 });
    navigated = true;
  } catch (_) { /* stayed */ }
  s.expect(navigated, `page opened /seo/article/ with keyword_id=${PICK_ID} (${page.url()})`);
  await page.waitForTimeout(8000);
  await s.shot("article-page");
  const accept = await waitForLog(new RegExp(`\\[FIRST_ARTICLE\\] accept(_blocked)? bot=${BOT}\\b`));
  console.log("[aosw] accept lines:\n" + accept.join("\n"));
  s.expect(accept.length > 0, `backend.log has [FIRST_ARTICLE] accept for ${BOT}: ${accept.join(" | ")}`);
  s.expect(accept.every((l) => /mode=click\b/.test(l)), "every accept line has mode=click");
  s.expect(accept.length === 1, `exactly one accept line (${accept.length})`);
  const final = await s.firestore(`bots/${BOT}`);
  console.log("[aosw] onboardingFirstArticle:", JSON.stringify(final?.onboardingFirstArticle));
  console.log("[aosw] setupWizard:", JSON.stringify(final?.setupWizard));
  console.log("[aosw] customInstruction:", JSON.stringify(final?.customInstruction));
}

async function oldPilot(s) {
  const page = s.page;

  s.step("aosw-old: an older pilot site (brief done, no pick approval) offers 'Pick your first article'");
  await openDashboard(s);
  const pickCard = page.getByRole("button", { name: "Pick your first article" });
  s.expect(await visible(pickCard, 60000), "setup card offers 'Pick your first article'");
  await s.shot("old-site-card");

  s.step("aosw-old-pick: the pick screen keeps 'Create article'");
  await pickCard.first().click();
  const dialog = page.getByRole("dialog");
  s.expect(await visible(dialog), "setup wizard dialog is open");
  const create = page.getByRole("button", { name: "Create article" });
  s.expect(await visible(create, 60000), "pick screen shows 'Create article'");
  s.expect((await page.getByRole("button", { name: "Continue to personalization" }).count()) === 0, "'Continue to personalization' is absent");
  await s.shot("old-site-pick");

  s.step("aosw-old-create: Create article completes setup and requests the article");
  await create.first().click();
  const done = await waitForBot(s, (b) => b.setupWizard?.completedAt, 60000);
  const sw = done?.setupWizard || {};
  s.expect(Boolean(sw.completedAt), `setupWizard.completedAt written (${sw.completedAt})`);
  s.expect(Boolean(sw.articlePreview?.acceptRequestedAt), `articlePreview.acceptRequestedAt written (${sw.articlePreview?.acceptRequestedAt})`);
  s.expect(!sw.agentOnboarding?.pickApprovedAt, "pickApprovedAt not written on the old path");
  await page.waitForTimeout(8000);
  await s.shot("old-site-after-create");
  console.log("[aosw-old] url:", page.url());
  console.log("[aosw-old] setupWizard:", JSON.stringify(sw));
}

async function run(s) {
  if (process.env.AO_PHASE === "old") return oldPilot(s);
  return pilot(s);
}

module.exports = { run };
