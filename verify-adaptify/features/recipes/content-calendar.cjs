// content-calendar: item states, drag-to-reschedule, publishing settings,
// list view, open an item. Needs seeds/content-calendar.py run the same day.

const BOT = "local-test-bot-001";
const KW = (id) => `bots/${BOT}/keywords/${id}`;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const CAL_URL = `/seo/dashboard?bot_id=${BOT}#content-plan`;

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

// "2026-10-30T12:00:00Z" -> {y, m, d} of that UTC day.
function utcDay(ts) {
  const dt = new Date(ts);
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth(), d: dt.getUTCDate() };
}

function nextWeekdayAfter({ y, m, d }) {
  const dt = new Date(Date.UTC(y, m, d));
  do {
    dt.setUTCDate(dt.getUTCDate() + 1);
  } while (dt.getUTCDay() === 0 || dt.getUTCDay() === 6);
  return { y: dt.getUTCFullYear(), m: dt.getUTCMonth(), d: dt.getUTCDate() };
}

const pad = (n) => String(n).padStart(2, "0");
const label = ({ m, d }) => `${MONTHS[m]} ${d}`;
const isoDay = ({ y, m, d }) => `${y}-${pad(m + 1)}-${pad(d)}`;

// The card is the parent of its title link.
const card = (page, title) => page.getByRole("link", { name: title, exact: true }).locator("xpath=..");

async function openCalendar(s) {
  await s.goto(CAL_URL);
  const line = s.page.getByText("Publishing weekly (4x/month)");
  if (!(await visible(line, 20000))) {
    await s.page.mouse.wheel(0, 6000);
  }
  return visible(line, 30000);
}

async function run(s) {
  const page = s.page;

  s.step("read seeded keyword dates");
  const planned = await s.firestore(KW("zz-verify-cal-planned"));
  const pinned = await s.firestore(KW("zz-verify-cal-pinned"));
  const published = await s.firestore(KW("zz-verify-cal-published"));
  s.expect(planned && planned.status === "added" && planned.pinnedDate === false, "seed: planned keyword is added and unpinned");
  s.expect(pinned && pinned.pinnedDate === true, "seed: pinned keyword has pinnedDate true");
  s.expect(published && published.status === "published", "seed: published keyword has status published");
  const target = nextWeekdayAfter(utcDay(pinned.plannedDate));

  s.step("cal-view: open the Content Plan calendar");
  s.expect(await openCalendar(s), "cadence line 'Publishing weekly (4x/month)' is visible");
  s.expect(await visible(page.getByRole("button", { name: "Calendar" })), "button 'Calendar' is visible");
  s.expect(await visible(page.getByRole("button", { name: "List" })), "button 'List' is visible");

  s.step("cal-states: badges for scheduled, manual, published");
  const plannedCard = card(page, "ZZ Verify Planned Article");
  const pinnedCard = card(page, "ZZ Verify Pinned Article");
  const publishedCard = card(page, "ZZ Verify Published Article");
  s.expect(await visible(plannedCard), "card 'ZZ Verify Planned Article' is visible");
  s.expect(await visible(plannedCard.getByText("Scheduled", { exact: true })), "planned card badge is 'Scheduled'");
  s.expect(await visible(pinnedCard.getByText("Manual", { exact: true })), "pinned card badge is 'Manual'");
  s.expect(await visible(publishedCard.getByText("Published", { exact: true })), "published card badge is 'Published'");
  s.expect((await publishedCard.getByTitle("Drag to reschedule").count()) === 0, "published card has no drag handle");
  await s.shot("calendar");

  s.step(`cal-reschedule: drag the planned card to ${label(target)}`);
  const dayLabel = page.getByText(label(target), { exact: true });
  s.expect(await visible(dayLabel), `day label '${label(target)}' is visible`);
  await plannedCard.getByTitle("Drag to reschedule").dragTo(dayLabel.first());
  const expectedPrefix = `${isoDay(target)}T01:00:00`;
  let kw = null;
  const end = Date.now() + 15000;
  while (Date.now() < end) {
    kw = await s.firestore(KW("zz-verify-cal-planned"));
    if (kw && kw.pinnedDate === true && String(kw.plannedDate).startsWith(expectedPrefix)) break;
    await new Promise((r) => setTimeout(r, 500));
  }
  s.expect(kw && String(kw.plannedDate).startsWith(expectedPrefix), `plannedDate starts with ${expectedPrefix} (got ${kw && kw.plannedDate})`);
  s.expect(kw && kw.pinnedDate === true, "pinnedDate == true");
  s.expect(kw && kw.manualPinnedByEmail === "test@adaptify.dev", `manualPinnedByEmail == test@adaptify.dev (got ${kw && kw.manualPinnedByEmail})`);
  s.expect(kw && !!kw.manualPinnedAt, "manualPinnedAt is set");
  s.expect(await visible(plannedCard.getByText("Manual", { exact: true })), "planned card badge is now 'Manual'");
  await s.shot("rescheduled");

  s.step("cal-settings: open Publishing Settings from the cadence line");
  await page.getByText("Publishing weekly (4x/month)").click();
  s.expect(await visible(page.getByText("Publishing Settings", { exact: true })), "'Publishing Settings' modal is visible");
  await s.shot("publishing-settings");

  s.step("cal-list: switch to List view");
  s.expect(await openCalendar(s), "calendar reloaded");
  await page.getByRole("button", { name: "List" }).click();
  await page.waitForURL(/contentView=list/, { timeout: 15000 });
  s.expect(page.url().includes("contentView=list"), "url has contentView=list");
  s.expect(await visible(page.getByText("Articles:", { exact: true })), "list label 'Articles:' is visible");
  await s.shot("list-view");

  s.step("cal-open: open the planned item from the calendar");
  s.expect(await openCalendar(s), "calendar reloaded");
  await page.getByRole("link", { name: "ZZ Verify Planned Article", exact: true }).click();
  await page.waitForURL(/\/seo\/article/, { timeout: 30000 });
  const url = page.url();
  s.expect(url.includes("keyword_id=zz-verify-cal-planned"), `article url has keyword_id=zz-verify-cal-planned (${url})`);
  s.expect(url.includes(`bot_id=${BOT}`) && url.includes("contentView=calendar"), "article url has bot_id and contentView=calendar");
  await s.shot("article-open");
}

module.exports = { run };
