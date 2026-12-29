import assert from "node:assert/strict";
import { chromium, type Page } from "playwright";
import { buildId } from "../shared/transport";

const base = process.env.PACE_WORKER_URL || "http://127.0.0.1:5181";
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  args: ["--disable-gpu", "--disable-dev-shm-usage"],
});
// Observe actual rollback frames on both pages. A connected channel and
// a healthy ping alone cannot prove the simulation is running.
async function observeFrames(page: Page) {
  await page.addInitScript(() => {
    const make = RTCPeerConnection.prototype.createDataChannel;
    RTCPeerConnection.prototype.createDataChannel = function(label, options) {
      const channel = make.call(this, label, options);
      (window as any).gameChannel = channel;
      return channel;
    };
    const clone = window.structuredClone;
    window.structuredClone = (value: any, options) => {
      if (value?.p?.length === 2 && typeof value.tick === "number") {
        (window as any).frameState = {tick:value.tick, phase:value.phase, x:value.p.map((f:any)=>f.x)};
      }
      return clone(value, options);
    };
  });
}
async function verifyFight(host: Page, guest: Page) {
  for (const page of [host,guest])
    await page.waitForFunction(() => (window as any).frameState?.phase === "fight", null, {timeout:20000});
  const before = await host.evaluate(() => (window as any).frameState);
  await host.keyboard.down("ArrowRight");
  await guest.keyboard.down("ArrowLeft");
  try {
    await Promise.all([host,guest].map(page => page.waitForFunction((start) => {
      const now = (window as any).frameState;
      return now.tick > start.tick + 5 && now.x[0] > start.x[0] + 4 && now.x[1] < start.x[1] - 4;
    }, before, {timeout:10000})));
  } finally {
    await host.keyboard.up("ArrowRight");
    await guest.keyboard.up("ArrowLeft");
  }
}
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const q = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const errors: string[] = [];
  const failedApi: string[] = [];
  for (const page of [p, q]) {
    page.on("pageerror", (error) => { errors.push(error.message); console.error("pageerror", error.message); });
    page.on("console", (message) => { if (message.type() === "error") console.error("console", message.text()); });
    page.on("response", (response) => {
      if (response.url().includes("/api/") && response.status() >= 400)
        failedApi.push(`${response.status()} ${response.url()}`);
    });
  }
  await Promise.all([observeFrames(p),observeFrames(q)]);
  await p.goto(base);
  await p.waitForTimeout(500);
  await p.locator('[data-action="online"]').click();
  await p.locator('[data-action="create"]').click();
  await p.waitForFunction(() => document.querySelector("#ui strong")?.textContent?.startsWith("Room "));
  const code = (await p.locator("#ui strong").innerText()).slice(5);
  await q.goto(`${base}/?room=${code}`);
  await q.getByText(/Guest 2/).waitFor({ timeout: 10000 });
  await p.locator('[data-action="pick0"]').click();
  await q.locator('[data-action="pick2"]').click();
  if (!(await p.locator('[data-action="stage14"]').count())) {
    console.error("Host lost character selection after guest join", await p.locator("#ui").innerText());
    await p.screenshot({ path: "docs/screens/worker-stage-selection-failed.png" });
  }
  await p.locator('[data-action="stage14"]').click();
  await p.waitForSelector('[data-action="stage14"].active');
  // Start immediately while the guest still holds its prior stage snapshot.
  await p.locator('[data-action="start"]').click();
  await q.locator('[data-action="start"]').click();
  await p.waitForSelector("#info", { timeout: 20000 });
  await q.waitForSelector("#info", { timeout: 20000 });
  await p.waitForFunction(() => /\d+ ms/.test(document.querySelector("#info")?.textContent || ""), null, { timeout: 30000 });
  await q.waitForFunction(() => /\d+ ms/.test(document.querySelector("#info")?.textContent || ""), null, { timeout: 30000 });
  await verifyFight(p,q);
  await p.locator('[data-action="menu"]').click();
  await p.locator('[data-action="connection"]').click();
  await p.waitForFunction(() => /Selected ICE path/.test(document.querySelector("#connectionReport")?.textContent || ""), null, { timeout: 10000 });
  const connectionReport = await p.locator("#connectionReport").innerText();
  assert.match(connectionReport, /Peer connected/);
  assert.match(connectionReport, /host|srflx|relay/);
  if (/last ICE error \d{3}/.test(connectionReport))
    assert.match(connectionReport, /non-fatal; peer connection is established/);
  await p.keyboard.press("Escape");
  // Lose a working connection during a fight, then require both simulations
  // to continue over HTTPS before allowing WebRTC to negotiate again.
  await p.route("**/api/signal/send", route => route.abort());
  const droppedAt = await p.evaluate(() => {
    (window as any).gameChannel.close();
    return (window as any).frameState.tick;
  });
  await Promise.all([p,q].map(page => page.waitForFunction(tick =>
    /Relay/.test(document.querySelector("#info")?.textContent || "") &&
    (window as any).frameState.tick > tick + 25, droppedAt, {timeout:15000})));
  await p.unroute("**/api/signal/send");
  await p.keyboard.down("ArrowRight");
  await q.keyboard.down("ArrowLeft");
  await p.keyboard.press("x");
  await q.keyboard.press("x");
  await p.waitForTimeout(1200);
  assert.ok(q.url().includes(`room=${code}`), "room URL stays reloadable during a match");
  await p.keyboard.up("ArrowRight");
  await q.keyboard.up("ArrowLeft");
  await q.reload();
  try {
    await q.waitForFunction(() => /\d+ ms/.test(document.querySelector("#info")?.textContent || ""), null, { timeout: 30000 });
  } catch (error) {
    console.error("Guest did not reconnect after reload", await q.locator("body").innerText(), await p.locator("body").innerText());
    await q.screenshot({ path: "docs/screens/worker-reconnect-failed.png" });
    throw error;
  }
  await p.waitForFunction(() => /\d+ ms/.test(document.querySelector("#info")?.textContent || ""), null, { timeout: 30000 });
  await q.waitForFunction(() => (window as any).frameState?.phase === "fight");
  await q.keyboard.down("ArrowRight");
  await p.keyboard.down("ArrowLeft");
  await q.keyboard.press("x");
  await p.keyboard.press("x");
  await p.waitForTimeout(900);
  await q.keyboard.up("ArrowRight");
  await p.keyboard.up("ArrowLeft");
  await p.keyboard.up("ArrowRight");
  await q.keyboard.up("ArrowLeft");
  if (process.env.PACE_SCREENSHOTS) await p.screenshot({ path: "docs/screens/online-worker.png" });
  assert.deepEqual(errors, []);
  assert.deepEqual(failedApi, []);
  console.log("Worker Site room, signaling, peer data channel, reload/reconnect, shared match and two-client input passed");
  await q.close();
  await p.close();

  // Simulate a tab that retained an older cached bundle. It must not enter
  // gameplay against the current simulation or produce divergent sword poses.
  const current = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const stale = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  await current.goto(base);
  await current.locator('[data-action="online"]').click();
  await current.locator('[data-action="create"]').click();
  await current.waitForFunction(() => document.querySelector("#ui strong")?.textContent?.startsWith("Room "));
  const mismatchCode = (await current.locator("#ui strong").innerText()).slice(5);
  await stale.route((url) => url.origin === new URL(base).origin && url.searchParams.has("room"), async (route) => {
    const response = await route.fetch();
    const source = await response.text();
    assert.ok(source.includes(buildId), "inline Worker bundle contains its build id");
    await route.fulfill({ response, body: source.replaceAll(buildId, `${buildId}-old`) });
  });
  await stale.goto(`${base}/?room=${mismatchCode}`);
  await stale.getByText(/Guest 2/).waitFor({ timeout: 10000 });
  await current.locator('[data-action="start"]').click();
  await stale.locator('[data-action="start"]').click();
  try {
    await Promise.all([current, stale].map((page) => page.waitForFunction(
      () => /Game version (mismatch|check failed)/.test(document.body.innerText), null, { timeout: 20000 },
    )));
  } catch (error) {
    console.error("Version mismatch diagnostic", {
      current: await current.locator("body").innerText(),
      stale: await stale.locator("body").innerText(),
    });
    await current.screenshot({ path: "docs/screens/worker-version-current-failed.png" });
    await stale.screenshot({ path: "docs/screens/worker-version-stale-failed.png" });
    throw error;
  }
  assert.doesNotMatch(await current.locator("body").innerText(), /\d+ ms · Good/);
  assert.match(await stale.locator("#info").innerText(), /version mismatch/i,
    "stale build must remain blocked from simulation and show the incompatibility");
  await stale.close();
  await current.close();
  console.log("Worker rejects a simulated stale browser build before starting gameplay");

  // The game view must not depend on WebRTC succeeding. Suppress every host
  // offer and verify both seats leave character select from the shared room
  // start state while the host-to-guest peer link is unavailable.
  const blockedHost = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  const blockedGuest = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  await Promise.all([observeFrames(blockedHost),observeFrames(blockedGuest)]);
  await blockedHost.route("**/api/signal/send", (route) => route.fulfill({
    status: 503,
    contentType: "application/json",
    body: JSON.stringify({ error: "blocked by start-transition regression test" }),
  }));
  for (const page of [blockedHost,blockedGuest]) {
    await page.route("**/api/room/relay",async route => {
      await new Promise(resolve => setTimeout(resolve,120));
      await route.continue();
    });
  }
  await blockedHost.goto(base);
  await blockedHost.locator('[data-action="online"]').click();
  await blockedHost.locator('[data-action="create"]').click();
  await blockedHost.waitForFunction(() => document.querySelector("#ui strong")?.textContent?.startsWith("Room "));
  const blockedCode = (await blockedHost.locator("#ui strong").innerText()).slice(5);
  await blockedGuest.goto(`${base}/?room=${blockedCode}`);
  await blockedGuest.getByText(/Guest 2/).waitFor({ timeout: 10000 });
  await blockedHost.locator('[data-action="start"]').click();
  await blockedGuest.locator('[data-action="start"]').click();
  await Promise.all([blockedHost, blockedGuest].map((page) => page.waitForSelector("#info", { timeout: 10000 })));
  await verifyFight(blockedHost,blockedGuest);
  assert.match(await blockedHost.locator("#info").innerText(),/Relay/);
  assert.ok(await blockedGuest.locator("#info").count());
  if (process.env.PACE_SCREENSHOTS) await blockedHost.screenshot({ path: "docs/screens/online-start-no-peer.png" });
  await blockedGuest.close();
  await blockedHost.close();
  console.log("Both seats fight and exchange movement over the relay even when peer signaling is unavailable");
} finally {
  await browser.close();
}
