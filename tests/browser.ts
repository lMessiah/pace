import { spawn } from "node:child_process";
import { once } from "node:events";
import { chromium, type Page } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  args: ["--disable-gpu", "--disable-dev-shm-usage"],
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
});
const url = process.env.PACE_URL || "http://127.0.0.1:5179";
const server = process.env.PACE_URL
  ? null
  : spawn(process.execPath, ["--import", "tsx", "server/index.ts"], {
      env: { ...process.env, PORT: "5179", DB_PATH: ":memory:" },
    });
if (server) {
  server.stderr.pipe(process.stderr);
  await once(server.stdout, "data");
}
const errors: string[] = [];
async function open(path = "") {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.on("crash", () => {
    errors.push("Chromium renderer crashed at " + p.url());
    console.error("Chromium renderer crashed at " + p.url());
  });
  await p.addInitScript(`window.log=[];window.WebSocket=class extends WebSocket {constructor(...a){super(...a);if(String(a[0]).endsWith('/play')){
 window.drop=()=>this.close()
 this.addEventListener('message',e=>{
 const m=JSON.parse(e.data)
 if(m.type==='sync'){
 const g=m.game
 window.latest=g
 if(g.tick%30===0||g.events.length||g.phase==='over')window.log.push([g.tick,g.stage,g.platforms[3]?.y,...g.p.flatMap(f=>[f.id,f.hp,f.vx,f.vy,f.nx,f.ny])])
 }
 })
 }}}`);
  await p.goto(url + path);
  return p;
}
const click = (p: Page, s: string) =>
  p
    .locator('[data-action="' + s + '"]')
    .last()
    .click({ timeout: 15000 });
const snap = async (p: Page, s: string) => {
  await p.waitForTimeout(300);
  await p.screenshot({ path: "docs/screens/" + s + ".png" });
};
try {
  const p = await open();
  const act = (s: string) => click(p, s);
  const press = (s: string) => p.keyboard.press(s, { delay: 65 });
  const user = "test" + Date.now().toString(36);
  async function fill() {
    await p.fill("[name=username]", user);
    await p.fill("[name=password]", "browser-example-only");
  }
  await snap(p, "title");
  await act("Settings");
  await snap(p, "settings");
  await act("schools");
  assert.equal(await p.locator(".schoolFighter").count(),9);
  await snap(p,"schools-fighters");
  await act("Settings");
  await act("help");
  await snap(p, "guide");
  await act("Settings");
  await p.check("#comboCounter");
  await p.reload();
  await act("Settings");
  assert(await p.isChecked("#comboCounter"));
  await snap(p, "settings-combo-counter");
  await p.uncheck("#comboCounter");
  await p.waitForSelector('[data-action="Controls"]');
  await act("Controls");
  await p.waitForSelector('[data-action="bind5"]');
  await snap(p, "controls");
  await act("bind5");
  await press("j");
  await act("Settings");
  await p.check("#motion");
  await p.reload();
  await act("Settings");
  assert(await p.isChecked("#motion"));
  await p.uncheck("#motion");
  await act("Controls");
  assert.equal(await p.locator("[data-action=bind5]").innerText(), "J");
  await act("bind2");
  await press("z");
  assert.equal(await p.locator("[data-action=bind2]").innerText(), "Z");
  assert.equal(await p.locator("[data-action=bind4]").innerText(), "Z");
  await act("toggleDashMode");
  assert.equal(await p.locator("[data-action=toggleDashMode]").innerText(), "Dash: Key");
  await act("bind13");
  await press("c");
  assert.equal(await p.locator("[data-action=bind13]").innerText(), "C");
  await p.reload();
  await act("Settings");
  await act("Controls");
  assert.equal(await p.locator("[data-action=bind2]").innerText(), "Z");
  assert.equal(await p.locator("[data-action=bind4]").innerText(), "Z");
  assert.equal(await p.locator("[data-action=bind13]").innerText(), "C");
  assert.equal(await p.locator("[data-action=toggleDashMode]").innerText(), "Dash: Key");
  await act("resetKeys");
  await act("toggleDashMode");
  await press("Escape");
  await act("tutorial");
  await snap(p, "tutorial-movement");
  assert.match(await p.locator(".courseIntro h2").innerText(), /movement/i);
  await act("course-advanced");
  await act("toggle-lesson-platform-airdash-nair");
  assert.equal(await p.locator("[data-action=toggle-lesson-platform-airdash-nair]").innerText(), "Remove drill");
  await p.reload();
  await act("tutorial");
  await act("course-advanced");
  assert.equal(await p.locator("[data-action=toggle-lesson-platform-airdash-nair]").innerText(), "Remove drill");
  await p.setViewportSize({ width: 390, height: 844 });
  await snap(p, "tutorial-mobile");
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.setViewportSize({ width: 1366, height: 768 });
  await act("home");
  await act("dojo");
  assert.equal(await p.locator(".lessonCard").count(),4);
  await act("dojoCategory-Trials");
  await act("dojoStart-grandmaster");
  assert.match(await p.locator("dialog").innerText(), /Face Karasu already/i);
  await snap(p,"dojo-grandmaster-confirm");
  await act("close");
  assert.equal(await p.locator("#dojoStatus").count(), 0);
  await act("dojoStart-grandmaster");
  await act("confirmKarasu");
  assert.match(await p.locator("#dojoStatus").innerText(), /KARASU/);
  await act("dojoRetry");
  assert.equal(await p.locator("dialog[open]").count(), 0);
  await act("dojoHub");
  await act("dojoCategory-Movement");
  await snap(p,"dojo-movement");
  await act("dojoStart-swallow");
  assert.match(await p.locator("#dojoStatus").innerText(),/0 \/ 3/);
  await snap(p,"dojo-zen-garden");
  await act("dojoHub");
  await act("home");
  await act("tutorial");
  await act("start-lesson-move-turn");
  assert.equal(await p.locator("#lessonSpeech").innerText(), "Move left, then right.");
  await snap(p, "tutorial-lesson");
  await p.setViewportSize({ width: 390, height: 844 });
  await snap(p, "tutorial-lesson-mobile");
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.keyboard.down("ArrowLeft");
  await p.waitForTimeout(500);
  await p.keyboard.up("ArrowLeft");
  await p.keyboard.down("ArrowRight");
  await p.waitForTimeout(500);
  await p.keyboard.up("ArrowRight");
  await p.waitForFunction(() => document.getElementById("lessonStatus")?.textContent?.startsWith("Complete"));
  assert.equal(await p.locator("#lessonSpeech").innerText(), "Complete.");
  await act("tutorialNext");
  assert.match(await p.locator(".lessonHudCopy h2").innerText(), /Short hop/);
  await act("tutorialCourse");
  assert.equal(await p.locator(".courseIntro > strong").count(), 0);
  assert.equal(await p.locator(".lessonCardTop b").first().innerText(), "DONE");
  assert.equal(await p.locator(".lessonCardTop small").first().textContent(), "1. Ground basics");
  await act("course-spacing");
  await snap(p, "tutorial-spacing");
  await act("start-lesson-spacing-tip");
  await p.keyboard.down("ArrowRight");
  await p.keyboard.down("x");
  await p.waitForTimeout(180);
  await p.keyboard.up("x");
  await p.keyboard.up("ArrowRight");
  await p.waitForFunction(() => document.getElementById("lessonStatus")?.textContent?.startsWith("Complete"));
  await act("tutorialCourse");
  await act("start-lesson-spacing-hilt");
  await p.keyboard.down("ArrowRight");
  await p.keyboard.down("x");
  await p.waitForTimeout(180);
  await p.keyboard.up("x");
  await p.keyboard.up("ArrowRight");
  await p.waitForFunction(() => document.getElementById("lessonStatus")?.textContent?.startsWith("Complete"));
  await act("tutorialCourse");
  await act("course-combos");
  await snap(p, "tutorial-combos");
  await act("start-lesson-air-juggle");
  assert(await p.locator("#tenguCoach .tenguFace").isVisible());
  assert(await p.locator("#lessonSpeech").isVisible());
  assert((await p.locator("#lessonSpeech").innerText()).length < 48);
  const coachPosition = await p.evaluate(() => {
    const coach = document.querySelector("#tenguCoach")!.getBoundingClientRect();
    const frame = document.querySelector("#frame")!.getBoundingClientRect();
    return { rightGap: frame.right - coach.right, topGap: coach.top - frame.top };
  });
  assert(coachPosition.rightGap >= 0 && coachPosition.rightGap < 30);
  assert(coachPosition.topGap >= 0 && coachPosition.topGap < 30);
  await snap(p, "tutorial-upair-juggle");
  await p.goto(url);
  await act("tutorial");
  await act("course-pressure");
  await snap(p, "tutorial-pressure");
  await act("start-lesson-down-tilt-shield");
  await p.keyboard.down("ArrowDown");
  await p.keyboard.press("x");
  await p.keyboard.up("ArrowDown");
  await p.waitForFunction(() => document.getElementById("lessonStatus")?.textContent?.startsWith("Complete"), null, { timeout: 12000 });
  await snap(p, "tutorial-down-tilt-shield");
  await act("tutorialCourse");
  await act("course-advanced");
  await act("start-lesson-shffl");
  await p.keyboard.down("z");
  await p.waitForTimeout(55);
  await p.keyboard.up("z");
  await p.waitForTimeout(180);
  await p.keyboard.press("x");
  await p.waitForTimeout(300);
  await p.keyboard.press("ArrowDown");
  await p.waitForFunction(() => document.getElementById("lessonStatus")?.textContent?.startsWith("Complete"), null, { timeout: 12000 });
  await snap(p, "tutorial-shffl");
  await act("tutorialCourse");
  await act("course-combos");
  await act("start-lesson-up-tilt-upair");
  await snap(p, "tutorial-up-tilt-upair");
  await p.goto(url);
  await act("tutorial");
  await act("course-combos");
  await act("start-lesson-dair-up-tilt");
  await snap(p, "tutorial-dair-up-tilt");
  await p.goto(url);
  await act("tutorial");
  await act("course-defense");
  await snap(p, "tutorial-defense");
  await act("start-lesson-jump-shield-exit");
  await p.keyboard.press("z");
  await p.waitForFunction(() => document.getElementById("lessonStatus")?.textContent?.startsWith("Complete"), null, { timeout: 12000 });
  await p.goto(url);
  await act("tutorial");
  await act("course-defense");
  await act("start-lesson-block-punish");
  await p.keyboard.down("Shift");
  await p.waitForFunction(() => document.getElementById("lessonStatus")?.textContent?.includes("✓ block"), null, { timeout: 12000 });
  await snap(p, "tutorial-block-punish");
  await p.keyboard.up("Shift");
  await p.goto(url);
  await act("tutorial");
  await act("course-defense");
  await act("start-lesson-mixed-shield-punish");
  await p.keyboard.down("Shift");
  await p.waitForFunction(() => document.getElementById("lessonStatus")?.textContent?.includes("✓ block"), null, { timeout: 12000 });
  await snap(p, "tutorial-mixed-shield-punish");
  await p.keyboard.up("Shift");
  await p.goto(url);
  await act("tutorial");
  await act("course-combos");
  await act("start-lesson-two-hit");
  await p.waitForTimeout(150);
  await p.keyboard.press("x");
  await p.waitForFunction(() => document.getElementById("lessonStatus")?.textContent?.startsWith("1 / 2"), null, { timeout: 12000 });
  await p.waitForTimeout(170);
  await p.keyboard.press("x");
  await p.waitForFunction(() => document.getElementById("lessonStatus")?.textContent?.startsWith("Complete"), null, { timeout: 12000 });
  await click(p,"tutorialDemo");
  await p.waitForFunction(() => document.getElementById("lessonStatus")?.textContent?.startsWith("Complete"), null, { timeout: 12000 });
  await click(p,"tutorialSlow");
  await click(p,"tutorialStepMode");
  await click(p,"tutorialStep");
  await click(p,"tutorialFullSpeed");
  await act("tutorialCourse");
  await act("course-mastery");
  await snap(p, "tutorial-mastery");
  assert.match(await p.locator(".lessonCard").allInnerTexts().then((items) => items.join(" ")), /Gale Force/);
  await act("start-lesson-kaze-gale-force");
  assert.match(await p.locator(".lessonHudCopy h2").innerText(), /Gale Force/);
  await snap(p, "tutorial-kaze-gale-force");
  await act("menu");
  await act("home");
  await act("Account");
  await fill();
  await act("register");
  await act("logout");
  await act("Account");
  await fill();
  await p.click("form .primary");
  await p.locator("[data-action=logout]").waitFor();
  await act("close");
  await act("Settings");
  await p.check("#comboCounter");
  await act("close");
  await act("online");
  await act("create");
  await p.waitForFunction(
    () => document.querySelector("strong")?.textContent?.length === 11,
  );
  const code = (await p.locator("#ui strong").innerText()).slice(5);
  const q = await open();
  await q.goto(url + "/?room=" + code);
  try { await q.getByText(/Guest 2/).waitFor({timeout:8000}); }
  catch { console.error("room join diagnostic", {code,host:await p.locator("#ui").innerText().catch(()=>"closed"),guest:await q.locator("#ui").innerText().catch(()=>"closed")}); await q.screenshot({path:"docs/screens/online-join-failed.png"}).catch(()=>{}); throw new Error("Second browser did not join the local room"); }
  assert.equal(await p.locator("#ruleset option").count(), 11);
  await p.selectOption("#ruleset", "custom");
  await p.waitForSelector("#ruleHp0");
  await snap(p, "rulesets");
  await p.selectOption("#ruleset", "challenge-master");
  await p.waitForFunction(() => document.querySelector("#ui")?.textContent?.includes("one Karasu player"));
  await snap(p,"challenge-master-rules");
  await p.selectOption("#ruleset", "standard");
  await snap(p, "room");
  await act("pick0");
  await click(q, "pick2");
  assert.equal(await p.locator(".maps button").count(), 16, "all original and new stages are selectable");
  await act("stage15");
  await q.waitForSelector("[data-action=stage15].active");
  await act("stage14");
  await q.waitForSelector("[data-action=stage14].active");
  await act("stage13");
  await q.waitForSelector("[data-action=stage13].active");
  await act("stage12");
  await q.waitForSelector("[data-action=stage12].active");
  await act("start");
  await click(q, "start");
  await q.waitForSelector("#info", { state: "attached" });
  await q.evaluate("window.drop()");
  await p.getByText(/Waiting for reconnect/).waitFor({ timeout: 12000 });
  await p.getByText(/P1 ·/).waitFor();
  await p.waitForFunction("latest.phase==='fight'");
  await p.keyboard.down("z");
  await p.waitForTimeout(420);
  await p.keyboard.up("z");
  await snap(p, "online");
  // Drive the local player through normal browser keys. Wait for neutral
  // before changing direction so that passing through doesn't pin us at a wall.
  await p.evaluate(`window.duel=setInterval(()=>{
 const [a,b]=latest.p,d=b.x-a.x
 const code=d>0?'ArrowRight':'ArrowLeft'
 if(window.held&&held!==code){dispatchEvent(new KeyboardEvent('keyup',{code:held}));window.held=null}
 if(!window.held){window.held=code;dispatchEvent(new KeyboardEvent('keydown',{code}))}
 if(Math.abs(d)<46){dispatchEvent(new KeyboardEvent('keydown',{code:'KeyX'}));dispatchEvent(new KeyboardEvent('keyup',{code:'KeyX'}))}
 },126)`);
  await p.waitForFunction(() => document.getElementById("info")?.textContent?.includes("HIT"), null, { timeout: 15000 });
  await p.getByText("Rematch", { exact: true }).waitFor({ timeout: 100000 });
  await p.evaluate("clearInterval(duel)");
  await q.getByText("Rematch", { exact: true }).waitFor();
  const snapshots = (await p.evaluate("window.log")) as number[][];
  const other = (await q.evaluate("window.log")) as number[][];
  const byTick = new Map(other.map((r) => [r[0], r]));
  const common = snapshots.filter((r) => byTick.has(r[0]));
  assert(common.length > 12);
  for (const r of common) {
    assert.deepEqual(r, byTick.get(r[0]));
    assert.equal(r[1], 12);
    assert.equal(r[3], 0);
    assert.equal(r[9], 2);
  }
  assert(new Set(common.map((r) => r[2])).size > 6);
  assert(common.some((r) => r[10] < 100 && r[13] !== 0));
  console.log("Matching authoritative snapshots", common.length);
  await snap(p, "victory");
  await act("start");
  await click(q, "start");
  await p.waitForSelector("#info", { state: "attached" });
  await press("Escape");
  await act("home");
  await q.close();
  await p.reload();
  await act("Account");
  await p.getByText(/1 game/).waitFor();
  await snap(p, "stats");
  await act("close");
  console.log("Account, settings, reconnect, match, rematch verified");
  await act("training");
  assert.equal(await p.locator(".schoolSelect button").count(), 9);
  await act("pick6");
  await press("v");
  assert.match(await p.locator(".costumePick").innerText(), /Costume 2\/4/);
  await act("stage8");
  await snap(p, "select");
  await act("start");
  await press("p");
  const frames = async (n: number) =>
    p.evaluate((count) => {
      for (let i = 0; i < count; i++) {
        window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyF" }));
        window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyF" }));
      }
    }, n);
  await p.keyboard.down("ArrowRight");
  await frames(78);
  await p.keyboard.up("ArrowRight");
  for (let n = 0; n < 3; n++) {
    await p.keyboard.press("x");
    await frames(n === 2 ? 12 : 9);
  }
  await snap(p, "triple");
  await p.getByText(/19 dmg · 3 hits/).waitFor({ timeout: 2500 });
  await press("h");
  await press("r");
  await press("t");
  assert.doesNotMatch(await p.locator("dialog").innerText(), /Gale|Unlimited|∞/i);
  await p.check("#boxes");
  await p.check("#shield");
  await p.selectOption("#dummy", "2");
  await p.selectOption("#attack", "5");
  await act("close");
  await p.keyboard.down("z");
  await p.waitForTimeout(230);
  await p.keyboard.up("z");
  await p.keyboard.press("x");
  await snap(p, "training");
  console.log(
    "FPS sample",
    await p.evaluate(async () => {
      const t = performance.now();
      for (let i = 0; i < 60; i++) await new Promise(requestAnimationFrame);
      return (60000 / (performance.now() - t)).toFixed(1);
    }),
  );
  await press("Escape");
  await act("home");
  await act("cpu");
  await p.selectOption("#bestOf", "2");
  await act("pick6");
  await act("stage8");
  await p.selectOption("#level", "3");
  await act("start");
  await p.waitForTimeout(2500);
  assert.equal(await p.locator("#tenguCoach").count(), 0, "Tengu is reserved for tutorial mode");
  await snap(p, "fight");
  await p.getByText("Rematch", { exact: true }).waitFor({ timeout: 130000 });
  assert.equal(await p.locator(".matchSummary").count(), 1);
  assert.equal(await p.locator(".matchSummary").evaluate((el) => getComputedStyle(el).position), "fixed");
  assert.match(await p.locator(".matchSummary").innerText(), /BEST OF 5/);
  await snap(p, "match-report");
  await act("start");
  await press("Escape");
  await act("home");
  await act("Account");
  await act("local");
  await p.getByText(/1 game/).waitFor();
  await act("close");
  for (const [width, height] of [
    [390, 844],
    [2560, 1080],
    [1920, 1080],
    [1440, 900],
  ]) {
    await p.setViewportSize({ width, height });
    await snap(p, "home-" + width);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  const staticSite = await open("/?static-host=1");
  await click(staticSite, "online");
  await staticSite.getByText(/Private rooms need the Pace game server/).waitFor();
  await snap(staticSite, "static-host");
  await click(staticSite, "close");
  await click(staticSite, "Account");
  await staticSite.getByText(/Sign-in and saved match statistics need/).waitFor();
  await staticSite.close();
  assert.deepEqual(errors, []);
  console.log("Training combo, CPU stats, rematch and viewport checks passed");
} finally {
  server?.kill();
  await browser.close();
}
