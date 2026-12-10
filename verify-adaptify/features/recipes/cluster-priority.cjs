// cluster-priority: drag a cluster into the top 3 on /seo/settings/keywords,
// click "Update Calendar", and prove the backend priority rebuild moved the
// movable calendar slots. Needs seeds/cluster-priority.py and zz-verify-cp-bot
// left out of -TestBotIds (the default list holds only local-test-bot-001).

const BOT = "zz-verify-cp-bot";
const BOT_PATH = `bots/${BOT}`;
const KW = (id) => `bots/${BOT}/keywords/${id}`;

const ORDER_BEFORE = ["Water Heater Repair", "Drain Cleaning", "Leak Detection", "Sump Pump", "Gas Line Repair"];
const ORDER_AFTER = ["Sump Pump", "Water Heater Repair", "Drain Cleaning", "Leak Detection", "Gas Line Repair"];
const HEADS = { a: "Water Heater Repair", b: "Drain Cleaning", c: "Leak Detection", d: "Sump Pump", e: "Gas Line Repair" };
const OVERRIDE_AFTER = { d: 10000, a: 9999, b: 9998, c: 9997, e: 9996 };
const CHILD_IDS = {
  a: ["zz-verify-cp-a-1", "zz-verify-cp-a-2", "zz-verify-cp-a-3"],
  b: ["zz-verify-cp-b-1", "zz-verify-cp-b-2"],
  c: ["zz-verify-cp-c-1", "zz-verify-cp-c-2", "zz-verify-cp-c-3"],
  d: ["zz-verify-cp-d-1", "zz-verify-cp-d-2", "zz-verify-cp-d-3", "zz-verify-cp-d-4"],
  e: ["zz-verify-cp-e-1", "zz-verify-cp-e-2"],
};
// 10 movable slots, shares 30/20/10 for the top 3: Sump Pump 3, Water Heater 2, Drain 1, rest 2 + 2.
const EXPECTED_PLANNED = { d: 3, a: 2, b: 1, c: 2, e: 2 };
const PIN_ID = "zz-verify-cp-a-pin";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function visible(locator, timeout = 30000) {
  try {
    await locator.first().waitFor({ state: "visible", timeout });
    return true;
  } catch (_) {
    return false;
  }
}

async function waitDoc(s, path, ok, timeoutMs = 90000) {
  const end = Date.now() + timeoutMs;
  let doc = null;
  while (Date.now() < end) {
    doc = await s.firestore(path);
    if (doc && ok(doc)) return doc;
    await sleep(1000);
  }
  return doc;
}

async function rowOrder(page) {
  const texts = await page.locator("[data-handler-id]").allInnerTexts();
  return texts.map((t) => {
    const hit = ORDER_BEFORE.find((name) => t.includes(name));
    return hit || t.trim();
  });
}

function row(page, name) {
  return page.locator("[data-handler-id]").filter({ has: page.getByText(name, { exact: true }) });
}

async function readChildren(s) {
  const out = {};
  for (const [letter, ids] of Object.entries(CHILD_IDS)) {
    for (const id of ids) out[id] = { letter, doc: await s.firestore(KW(id)) };
  }
  return out;
}

// The content plan mounts lazily below the fold; the hash forces it to mount.
async function openCalendar(s) {
  await s.goto(`/seo/dashboard?bot_id=${BOT}#content-plan`);
  await s.page.locator("a[href*='contentView=calendar']").first().waitFor({ timeout: 45000 }).catch(() => {});
  await sleep(2000);
}

async function calendarKeywordIds(page) {
  const hrefs = await page.locator("a[href*='contentView=calendar']").evaluateAll((els) => els.map((e) => e.getAttribute("href") || ""));
  const ids = new Set();
  for (const h of hrefs) {
    const m = h.match(/keyword_id=([^&]+)/);
    if (m) ids.add(decodeURIComponent(m[1]));
  }
  return [...ids];
}

async function run(s) {
  const page = s.page;

  s.step("precondition: seeded order, no pending request, Sump Pump undated");
  const bot0 = await s.firestore(BOT_PATH);
  s.expect(bot0 && bot0.autoPublishEvery === 1, `seed: autoPublishEvery == 1 (got ${bot0 && bot0.autoPublishEvery})`);
  s.expect(bot0 && !bot0.dontTrigger, "seed: bot has no dontTrigger");
  s.expect(bot0 && !bot0.rescheduleWithPriority && !bot0.lastRescheduledAt, "seed: no rescheduleWithPriority and no lastRescheduledAt");
  const pin0 = await s.firestore(KW(PIN_ID));
  s.expect(pin0 && pin0.pinnedDate === true && !!pin0.plannedDate, "seed: pinned control keyword has pinnedDate true and a plannedDate");
  const before = await readChildren(s);
  const dPlannedBefore = CHILD_IDS.d.filter((id) => before[id].doc && before[id].doc.plannedDate).length;
  s.expect(dPlannedBefore === 0, `seed: Sump Pump keywords with plannedDate == 0 (got ${dPlannedBefore})`);

  s.step("calendar before: open the site dashboard's content plan");
  await openCalendar(s);
  const calBefore = await calendarKeywordIds(page);
  // An unmounted calendar has no cards, which would make the next check pass for the wrong reason.
  s.expect(calBefore.length > 0, `calendar mounted with seeded cards (got ${calBefore.length})`);
  s.expect(!calBefore.some((id) => CHILD_IDS.d.includes(id)), `calendar before shows no Sump Pump article (ids: ${calBefore.join(",")})`);
  await s.shot("calendar-before");

  s.step("cp-order: open /seo/settings/keywords and read the cluster order");
  await s.goto(`/seo/settings/keywords?bot_id=${BOT}`);
  s.expect(await visible(page.getByText("Clusters in Content Plan", { exact: true })), "'Clusters in Content Plan' is visible");
  await page.locator("[data-handler-id]").first().waitFor({ state: "visible", timeout: 30000 });
  await sleep(1500);
  const order0 = await rowOrder(page);
  s.expect(JSON.stringify(order0) === JSON.stringify(ORDER_BEFORE), `cluster order before == ${ORDER_BEFORE.join(" > ")} (got ${order0.join(" > ")})`);
  await s.shot("keywords-before-drag");

  s.step("cp-drag: drag 'Sump Pump' onto the top half of 'Water Heater Repair'");
  const source = row(page, "Sump Pump");
  const target = row(page, "Water Heater Repair");
  try {
    await source.dragTo(target, { sourcePosition: { x: 24, y: 20 }, targetPosition: { x: 24, y: 6 }, timeout: 10000 });
  } catch (_) {
    const sb = await source.boundingBox();
    const tb = await target.boundingBox();
    await page.mouse.move(sb.x + 24, sb.y + sb.height / 2);
    await page.mouse.down();
    await sleep(300);
    await page.mouse.move(tb.x + 24, tb.y + 6, { steps: 25 });
    await sleep(500);
    await page.mouse.up();
  }
  await sleep(2500);
  const order1 = await rowOrder(page);
  s.expect(JSON.stringify(order1) === JSON.stringify(ORDER_AFTER), `cluster order after == ${ORDER_AFTER.join(" > ")} (got ${order1.join(" > ")})`);

  s.step("cp-order: read topic_potential_user_override on every head");
  for (const [letter, want] of Object.entries(OVERRIDE_AFTER)) {
    const head = await waitDoc(s, KW(`zz-verify-cp-head-${letter}`), (d) => d.topic_potential_user_override === want, 15000);
    s.expect(head && head.topic_potential_user_override === want, `${HEADS[letter]} topic_potential_user_override == ${want} (got ${head && head.topic_potential_user_override})`);
  }

  s.step("cp-apply: the 'Priority order saved' card offers 'Update Calendar'");
  s.expect(await visible(page.getByText("Priority order saved", { exact: true }), 10000), "'Priority order saved' card is visible");
  const update = page.getByRole("button", { name: "Update Calendar" });
  s.expect(await visible(update, 5000), "button 'Update Calendar' is visible");
  await s.shot("priority-order-saved");
  const botMid = await s.firestore(BOT_PATH);
  s.expect(botMid && !botMid.rescheduleWithPriority, "no rescheduleWithPriority before the click (drag alone does not request a rebuild)");
  await update.click();
  s.expect(await (async () => {
    try { await page.getByText("Priority order saved", { exact: true }).waitFor({ state: "hidden", timeout: 15000 }); return true; } catch (_) { return false; }
  })(), "'Priority order saved' card closes after the click");

  s.step("cp-reshuffle: wait for the backend to finish and clear the request");
  const bot1 = await waitDoc(s, BOT_PATH, (d) => !!d.lastRescheduledAt && !d.rescheduleWithPriority && !d.isRescheduling, 120000);
  s.expect(bot1 && !!bot1.lastRescheduledAt, `lastRescheduledAt is set (got ${bot1 && bot1.lastRescheduledAt})`);
  s.expect(bot1 && bot1.rescheduleWithPriority === undefined, "rescheduleWithPriority is cleared");
  s.expect(bot1 && bot1.rescheduleWithPriorityAttempts === undefined, "rescheduleWithPriorityAttempts is cleared");
  s.expect(bot1 && bot1.isRescheduling === undefined, "isRescheduling is cleared");

  s.step("cp-reshuffle: count planned keywords per cluster");
  const after = await readChildren(s);
  const planned = [];
  for (const [letter, want] of Object.entries(EXPECTED_PLANNED)) {
    const ids = CHILD_IDS[letter].filter((id) => after[id].doc && after[id].doc.plannedDate);
    ids.forEach((id) => planned.push({ id, letter, at: Date.parse(after[id].doc.plannedDate) }));
    s.expect(ids.length === want, `${HEADS[letter]}: keywords with plannedDate == ${want} (got ${ids.length}: ${ids.join(",")})`);
  }
  s.expect(planned.length === 10, `movable keywords with plannedDate == 10 (got ${planned.length})`);
  for (const id of ["zz-verify-cp-d-1", "zz-verify-cp-d-2", "zz-verify-cp-d-3"]) {
    s.expect(!!(after[id].doc && after[id].doc.plannedDate), `${id} (highest-potential Sump Pump ideas) has a plannedDate`);
  }
  s.expect(!(after["zz-verify-cp-d-4"].doc && after["zz-verify-cp-d-4"].doc.plannedDate), "zz-verify-cp-d-4 (lowest potential) stays undated");
  planned.sort((x, y) => x.at - y.at);
  s.expect(planned.length > 0 && planned[0].letter === "d", `earliest rebuilt slot belongs to Sump Pump (got ${planned[0] && planned[0].id})`);

  s.step("protected docs: pinned keyword and cluster heads");
  const pin1 = await s.firestore(KW(PIN_ID));
  s.expect(pin1 && pin1.pinnedDate === true, "pinned keyword keeps pinnedDate true");
  s.expect(pin1 && pin1.plannedDate === pin0.plannedDate, `pinned keyword keeps plannedDate ${pin0.plannedDate} (got ${pin1 && pin1.plannedDate})`);
  for (const letter of Object.keys(HEADS)) {
    const head = await s.firestore(KW(`zz-verify-cp-head-${letter}`));
    s.expect(head && !head.plannedDate, `${HEADS[letter]} head has no plannedDate`);
  }

  s.step("cp-calendar: the dashboard calendar now shows a Sump Pump article");
  await openCalendar(s);
  const calAfter = await calendarKeywordIds(page);
  s.expect(calAfter.includes("zz-verify-cp-d-1"), `calendar shows zz-verify-cp-d-1 (ids: ${calAfter.join(",")})`);
  await s.shot("calendar-after");
}

module.exports = { run };
