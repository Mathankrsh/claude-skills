// agent-onboarding-paused: the pilot's first article waits, paused, on its own
// page while the setup agent asks for the brief there.
//
// Seed: seeds/agent-onboarding-single-wizard.py on a fresh emulator. Sign in as
// the pilot: DRIVE_EMAIL=mathanbuilds@gmail.com DRIVE_PASSWORD=pilot-local-123
// Needs vendor groups anthropic,openai (the brief is a real agent turn).
//
// AO_PHASE=go (default): Create first article -> paused page -> short brief ->
//   "go" -> writing starts. Reload checks the brief starts only once.
// AO_PHASE=writenow: reseed first. Create first article -> paused page ->
//   dashboard card "Your first article is waiting" -> Open article -> Write now.

const fs = require("fs");
const path = require("path");

const BOT = "demo_site";
const PICK_ID = "kw-pick";
const AGENT_WAIT = 150000;
const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");
const PAUSED_HEADING = "This article starts once you agree how it's written";

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

async function waitFor(fn, timeout = AGENT_WAIT, every = 3000) {
  const end = Date.now() + timeout;
  let value = null;
  while (Date.now() < end) {
    value = await fn();
    if (value) return value;
    await new Promise((r) => setTimeout(r, every));
  }
  return value;
}

function backendLog() {
  try {
    const raw = fs.readFileSync(path.join(WORK, "dev", "run", "current.json"), "utf8").replace(/^﻿/, "");
    return fs.readFileSync(path.join(JSON.parse(raw).runDir, "backend.log"), "utf8");
  } catch (e) {
    return `(backend.log unreadable: ${e.message})`;
  }
}

// Lines logged since this drive started, so an earlier drive on the same
// stack never counts.
const LOG_START = backendLog().split(/\r?\n/).length;
function logLines(pattern) {
  return backendLog().split(/\r?\n/).slice(LOG_START).filter((l) => pattern.test(l));
}

async function sidebarText(sidebar) {
  try {
    return await sidebar.first().innerText();
  } catch (_) {
    return "";
  }
}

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

function origin(page) {
  return new URL(page.url()).origin;
}

// Dashboard -> setup card -> wizard pick -> Create first article -> paused page.
async function toPausedArticle(s) {
  const page = s.page;
  const sidebar = page.locator("aside").filter({ has: page.locator("#product-sidebar-prompt") });

  s.step("aop-card: the setup card shows step segments with 'Site added' filled, no count");
  await page.goto(`${origin(page)}/seo/dashboard?bot_id=${BOT}`);
  s.expect(await visible(sidebar, 60000), "setup chat sidebar is open");
  const continueSetup = page.getByRole("button", { name: /^(Continue|Start) setup$/ });
  s.expect(await visible(continueSetup, AGENT_WAIT), "setup card button is shown");
  const segs = sidebar.locator('[aria-label^="Setup progress:"]');
  s.expect(await visible(segs, 10000), "card shows the segmented progress bar");
  s.expect(await visible(sidebar.locator('[title="Site added"].bg-brand-purple'), 5000), "'Site added' segment is filled");
  s.expect((await sidebar.getByText(/^\d+ of \d+ done$/).count()) === 0, "no 'N of M done' count in the card");
  await s.shot("setup-card");

  s.step("aop-pick: the wizard pick reads 'Create first article' and its header has no progress bar");
  await continueSetup.first().click();
  const dialog = page.getByRole("dialog");
  s.expect(await visible(dialog), "setup wizard dialog is open");
  const create = page.getByRole("button", { name: "Create first article" });
  s.expect(await visible(create, 60000), "pick screen shows 'Create first article'");
  s.expect((await dialog.locator('[aria-label^="Setup progress:"]').count()) === 0, "wizard header shows no progress bar");
  s.expect((await page.getByRole("button", { name: "Continue to personalization" }).count()) === 0, "'Continue to personalization' is gone");
  await s.shot("wizard-pick");

  s.step("aop-approve: Create first article saves the pick and opens its article page, paused");
  await create.first().click();
  let navigated = false;
  try {
    await page.waitForURL((u) => u.pathname.startsWith("/seo/article") && u.searchParams.get("keyword_id") === PICK_ID, { timeout: 30000 });
    navigated = true;
  } catch (_) { /* stayed */ }
  s.expect(navigated, `article page opened with keyword_id=${PICK_ID} (${page.url()})`);
  const bot = await s.firestore(`bots/${BOT}`);
  const sw = bot?.setupWizard || {};
  s.expect(Boolean(sw.agentOnboarding?.pickApprovedAt), "pickApprovedAt written");
  s.expect(!sw.completedAt, "setupWizard.completedAt not written (writing has not started)");
  s.expect(!sw.articlePreview?.acceptRequestedAt, "acceptRequestedAt not written");
  s.expect(await visible(page.getByText(PAUSED_HEADING), 60000), "paused panel heading is shown");
  s.expect(await visible(page.getByRole("button", { name: "Write Article Now" }), 10000), "Write Article Now is shown");
  s.expect((await page.getByText("Add a focus first").count()) === 0, "no 'Add a focus first' on the paused pick");
  return { page, sidebar };
}

async function goPhase(s) {
  const { page, sidebar } = await toPausedArticle(s);

  s.step("aop-brief: the setup agent opens a short brief beside the paused article, once");
  s.expect(await visible(sidebar, 60000), "sidebar is open on the article page");
  const kickoff = await waitFor(async () => (await s.firestore(`bots/${BOT}`))?.setupWizard?.agentOnboarding?.briefKickoffAt, 30000);
  s.expect(Boolean(kickoff), `briefKickoffAt written (${kickoff})`);
  const brief = await waitForReply(page, sidebar, "");
  s.expect(Boolean(brief), "the agent posted the brief");
  // The sidebar has loaded (the brief is in it), so absence here is real.
  s.expect(
    (await sidebar.getByRole("button", { name: "Open article" }).count()) === 0,
    "no 'Open article' card on the paused article itself",
  );
  await page.waitForTimeout(3000);
  await s.shot("paused-article-with-brief");
  const briefText = (await sidebarText(sidebar)) || "";
  console.log("[aop] sidebar with brief:\n" + briefText.slice(-2500));
  const kw = await s.firestore(`bots/${BOT}/keywords/${PICK_ID}`);
  s.expect(!kw?.start_creating, "the paused pick has no start_creating");
  s.expect(!kw?.articleCreationStarted, "the paused pick has not started");
  const agentThreadLines = logLines(/site_onboarding/).length;
  console.log(`[aop] backend lines mentioning site_onboarding: ${agentThreadLines}`);

  s.step("aop-reload: reloading the paused article does not start a second brief");
  const before = await sidebarText(sidebar);
  await page.reload();
  await page.waitForTimeout(20000);
  const after = await s.firestore(`bots/${BOT}`);
  s.expect(
    String(after?.setupWizard?.agentOnboarding?.briefKickoffAt) === String(kickoff),
    "briefKickoffAt unchanged after reload",
  );
  await s.shot("after-reload");
  console.log(`[aop] sidebar length before/after reload: ${before.length}/${(await sidebarText(sidebar)).length}`);

  s.step("aop-part2: 'next' saves part 1 and shows part 2");
  const PART1 = ["voice", "readers", "length", "point_of_view", "terms", "ctas"];
  const beforeNext = await sidebarText(sidebar);
  await send(page, "next");
  const part2 = await waitForReply(page, sidebar, beforeNext);
  s.expect(Boolean(part2), "the agent replied to 'next'");
  const afterNext = await s.firestore(`bots/${BOT}`);
  const items = afterNext?.editorialBrief?.items || {};
  const savedPart1 = PART1.filter((k) => ["agreed", "changed", "skipped"].includes(items[k]?.status));
  console.log("[aop] brief item statuses after next:", JSON.stringify(Object.fromEntries(Object.entries(items).map(([k, v]) => [k, v?.status]))));
  s.expect(savedPart1.length === PART1.length, `part 1 items saved (${savedPart1.join(",")})`);
  s.expect(!afterNext?.setupWizard?.completedAt, "writing not started after part 1");
  await s.shot("brief-part2");
  console.log("[aop] sidebar after next:\n" + (part2 || "").slice(-1800));

  s.step("aop-go: 'go' agrees the brief and starts writing");
  await send(page, "go");
  let done = await waitFor(async () => {
    const b = await s.firestore(`bots/${BOT}`);
    return b?.setupWizard?.completedAt ? b : null;
  });
  if (!done) {
    await s.shot("after-go");
    console.log("[aop] sidebar after go:\n" + (await sidebarText(sidebar)).slice(-2000));
    s.step("aop-go-retry: one follow-up");
    await send(page, "Yes, start writing.");
    done = await waitFor(async () => {
      const b = await s.firestore(`bots/${BOT}`);
      return b?.setupWizard?.completedAt ? b : null;
    });
  }
  const sw = done?.setupWizard || {};
  s.expect(Boolean(sw.completedAt), `setupWizard.completedAt written (${sw.completedAt})`);
  s.expect(Boolean(sw.articlePreview?.acceptRequestedAt), "acceptRequestedAt written");
  s.expect(sw.agentOnboarding?.briefSkipped === false, `briefSkipped is false (${sw.agentOnboarding?.briefSkipped})`);
  const accept = await waitFor(async () => {
    const l = logLines(new RegExp(`\\[FIRST_ARTICLE\\] accept(_blocked)? bot=${BOT}\\b`));
    return l.length ? l : null;
  }, 60000, 2000);
  console.log("[aop] accept lines:\n" + (accept || []).join("\n"));
  s.expect(Boolean(accept) && accept.length === 1, `one [FIRST_ARTICLE] accept line (${(accept || []).length})`);
  s.expect(Boolean(accept) && accept.every((l) => /mode=click\b/.test(l)), "accept in click mode");
  await page.waitForTimeout(8000);
  await s.shot("writing-started");
  s.expect((await page.getByText(PAUSED_HEADING).count()) === 0, "paused panel is gone once writing starts");
  console.log("[aop] setupWizard:", JSON.stringify(sw));
}

async function writeNowPhase(s) {
  const { page } = await toPausedArticle(s);
  await s.shot("paused-article");

  s.step("aop-card-waiting: the dashboard card says the first article is waiting");
  await page.goto(`${origin(page)}/seo/dashboard?bot_id=${BOT}`);
  const sidebar = page.locator("aside").filter({ has: page.locator("#product-sidebar-prompt") });
  s.expect(await visible(sidebar.getByText("Your first article is waiting"), 60000), "card title 'Your first article is waiting'");
  const open = sidebar.getByRole("button", { name: "Open article" });
  s.expect(await visible(open, 10000), "card button 'Open article'");
  await s.shot("card-waiting");
  await open.first().click();
  let back = false;
  try {
    await page.waitForURL((u) => u.pathname.startsWith("/seo/article") && u.searchParams.get("keyword_id") === PICK_ID, { timeout: 30000 });
    back = true;
  } catch (_) { /* stayed */ }
  s.expect(back, "Open article returns to the paused article");

  s.step("aop-writenow: Write now skips the brief and starts writing");
  const writeNow = page.getByRole("button", { name: "Write Article Now" });
  s.expect(await visible(writeNow, 60000), "Write Article Now is shown");
  await writeNow.first().click();
  const done = await waitFor(async () => {
    const b = await s.firestore(`bots/${BOT}`);
    return b?.setupWizard?.completedAt ? b : null;
  }, 60000);
  const sw = done?.setupWizard || {};
  s.expect(Boolean(sw.completedAt), `setupWizard.completedAt written (${sw.completedAt})`);
  s.expect(sw.agentOnboarding?.briefSkipped === true, `briefSkipped is true (${sw.agentOnboarding?.briefSkipped})`);
  s.expect(Boolean(sw.articlePreview?.acceptRequestedAt), "acceptRequestedAt written");
  const accept = await waitFor(async () => {
    const l = logLines(new RegExp(`\\[FIRST_ARTICLE\\] accept(_blocked)? bot=${BOT}\\b`));
    return l.length ? l : null;
  }, 60000, 2000);
  console.log("[aop] accept lines:\n" + (accept || []).join("\n"));
  s.expect(Boolean(accept) && accept.length === 1, `one [FIRST_ARTICLE] accept line (${(accept || []).length})`);
  await page.waitForTimeout(8000);
  await s.shot("writing-started");
}

async function run(s) {
  if (process.env.AO_PHASE === "writenow") return writeNowPhase(s);
  return goPhase(s);
}

module.exports = { run };
