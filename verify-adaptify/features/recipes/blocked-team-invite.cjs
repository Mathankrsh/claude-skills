// blocked-team-invite: an invite to an email that already has its own subscription
// is moved from teams.emails to teams.blockedInviteEmails by add_team_member, shown
// as "Invite blocked" in Team Members, and cleared by Remove. Control: an invite to
// an email with no account stays Pending in emails.
// Needs seeds/blocked-team-invite.py. EXPECT_OLD=1 flips the checks for a "before"
// run on origin/main, where the blocked email stays in emails as Pending.

const path = require("path");
const { execFileSync } = require("child_process");

const WORK = path.resolve(__dirname, "..", "..", "..", "..", "..");
const PY = path.join(WORK, "article-writer-cloud-repo", "venv", "Scripts", "python.exe");
const FS_PY = path.join(WORK, "dev", "drive", "fs.py");
const PAGE = "/seo/my-account";
const BLOCKED = "owner@paid-agency.test";
const CONTROL = "new-member@client.test";
const EXPECT_OLD = process.env.EXPECT_OLD === "1";

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

function teamId() {
  const out = execFileSync(PY, [FS_PY, "list", "teams", "--limit", "20"], { encoding: "utf8" });
  const teams = JSON.parse(out.slice(out.indexOf("{")));
  return Object.keys(teams).find((id) => teams[id].ownerEmail === "test@adaptify.dev");
}

async function waitForTeam(s, id, test, timeoutMs = 60000) {
  const start = Date.now();
  let team = null;
  while (Date.now() - start < timeoutMs) {
    team = await s.firestore(`teams/${id}`);
    if (team && test(team)) return team;
    await new Promise((r) => setTimeout(r, 1500));
  }
  return team;
}

async function openTeamMembers(s) {
  await s.goto(PAGE);
  await s.page.getByRole("button", { name: "Team Members", exact: true }).first().click();
  await s.page.getByRole("button", { name: "Invite Team Members" }).first().waitFor({ state: "visible", timeout: 30000 });
}

function row(page, email) {
  return page.locator("tr", { hasText: email });
}

async function invite(s, email) {
  const page = s.page;
  await page.getByRole("button", { name: "Invite Team Members" }).first().click();
  await page.getByPlaceholder("Email address").fill(email);
  await page.getByRole("button", { name: "Invite Member" }).click();
  await page.waitForLoadState("domcontentloaded");
}

async function run(s) {
  const page = s.page;
  const id = teamId();
  s.expect(Boolean(id), `found the test user's team (${id})`);

  s.step("open My Account and wait for the Team Members table");
  await openTeamMembers(s);
  s.expect(await visible(row(page, "test@adaptify.dev")), "Team Members shows the owner row");
  await s.shot("team-members-before");

  s.step(`invite ${BLOCKED}, whose email already has an active subscription`);
  await invite(s, BLOCKED);
  const afterBlocked = await waitForTeam(s, id, (t) =>
    EXPECT_OLD
      ? (t.emails || []).includes(BLOCKED) && t.lastMembershipMutation !== undefined
      : (t.blockedInviteEmails || []).includes(BLOCKED)
  );
  const emails = (afterBlocked && afterBlocked.emails) || [];
  const blocked = (afterBlocked && afterBlocked.blockedInviteEmails) || [];
  if (EXPECT_OLD) {
    s.expect(emails.includes(BLOCKED), `old code: blocked email stays in teams.emails (${JSON.stringify(emails)})`);
  } else {
    s.expect(!emails.includes(BLOCKED), `blocked email left teams.emails (${JSON.stringify(emails)})`);
    s.expect(blocked.includes(BLOCKED), `blocked email is in teams.blockedInviteEmails (${JSON.stringify(blocked)})`);
    const mutation = (afterBlocked && afterBlocked.lastMembershipMutation) || {};
    s.expect(mutation.action === "blocked_invite_email_moved", `lastMembershipMutation.action=${mutation.action}`);
  }

  s.step("reload and look at the blocked row");
  await openTeamMembers(s);
  s.expect(await visible(row(page, BLOCKED)), `Team Members lists ${BLOCKED}`);
  if (EXPECT_OLD) {
    s.expect(await visible(row(page, BLOCKED).getByText("Pending", { exact: true }), 5000), "old code: row shows Pending");
  } else {
    s.expect(await visible(row(page, BLOCKED).getByText("Invite blocked"), 5000), "row shows the Invite blocked pill");
    s.expect(await visible(row(page, BLOCKED).getByText(/already has its own subscription/), 5000), "row explains why");
    s.expect(!(await row(page, BLOCKED).getByText("Pending", { exact: true }).count()), "row does not show Pending");
  }
  await s.shot("blocked-row");

  s.step(`control: invite ${CONTROL}, who has no account`);
  await invite(s, CONTROL);
  const afterControl = await waitForTeam(s, id, (t) => (t.emails || []).includes(CONTROL));
  s.expect((afterControl.emails || []).includes(CONTROL), "control email is in teams.emails");
  s.expect(!(afterControl.blockedInviteEmails || []).includes(CONTROL), "control email is not blocked");
  await openTeamMembers(s);
  s.expect(await visible(row(page, CONTROL).getByText("Pending", { exact: true })), "control row shows Pending");
  await s.shot("control-pending");

  if (EXPECT_OLD) return;

  s.step("open the blocked row's menu: only Remove is offered");
  await row(page, BLOCKED).locator("[data-menu-button]").click();
  s.expect(await visible(page.getByRole("button", { name: "Remove from Team" }), 5000), "menu offers Remove from Team");
  s.expect(!(await page.getByRole("button", { name: "Change Role" }).count()), "menu hides Change Role");
  await s.shot("blocked-row-menu");

  s.step("remove the blocked row");
  await page.getByRole("button", { name: "Remove from Team" }).click();
  await page.getByRole("button", { name: "Remove", exact: true }).click();
  const afterRemove = await waitForTeam(s, id, (t) => !(t.blockedInviteEmails || []).includes(BLOCKED));
  s.expect(!(afterRemove.blockedInviteEmails || []).includes(BLOCKED), `blockedInviteEmails cleared (${JSON.stringify(afterRemove.blockedInviteEmails)})`);
  s.expect((afterRemove.emails || []).includes(CONTROL), "control invite untouched by the remove");
  await openTeamMembers(s);
  s.expect(await visible(row(page, CONTROL)), "Team Members loaded after remove");
  s.expect(!(await row(page, BLOCKED).count()), "blocked row is gone");
  await s.shot("after-remove");
}

module.exports = { run };
