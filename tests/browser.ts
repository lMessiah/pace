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
  await act("Account");
  await fill();
  await act("register");
  await act("logout");
  await act("Account");
  await fill();
  await p.click("form .primary");
  await p.locator("[data-action=logout]").waitFor();
  await act("close");
  await act("online");
  await act("create");
  await p.waitForFunction(
    () => document.querySelector("strong")?.textContent?.length === 11,
  );
  const code = (await p.locator("#ui strong").innerText()).slice(5);
  const q = await open();
  await q.addInitScript(
    "window.WebSocket=class extends WebSocket {constructor(...a){super(...a);if(String(a[0]).endsWith('/play'))window.drop=()=>this.close()}}",
  );
  await q.goto(url + "/?room=" + code);
  await q.getByText(/Guest 2/).waitFor();
  await snap(p, "room");
  await act("pick3");
  await act("start");
  await click(q, "start");
  await q.waitForSelector("#gear");
  await q.evaluate("window.drop()");
  await p.getByText(/Waiting for reconnect/).waitFor({ timeout: 5000 });
  await p.getByText(/P1 ·/).waitFor();
  console.log("Reconnected");
  await p.keyboard.down("d");
  await p.keyboard.down("w");
  const fight = async () => {
    const deadline = Date.now() + 125000;
    while (
      !(await p.getByText("Rematch", { exact: true }).count()) &&
      Date.now() < deadline
    ) {
      await press("n");
      await p.waitForTimeout(100);
    }
    await p.getByText("Rematch", { exact: true }).waitFor({ timeout: 2000 });
    await p.keyboard.up("d");
    await p.keyboard.up("w");
  };
  await fight();
  await snap(p, "victory");
  await act("start");
  await click(q, "start");
  await p.waitForSelector("#gear");
  await p.keyboard.press("Escape");
  await act("home");
  await q.close();
  await p.reload();
  await act("Account");
  await p.getByText(/1 game/).waitFor();
  await snap(p, "stats");
  await act("close");
  console.log("Online match, rematch, stats passed");
  await act("Controls");
  await act("bind4");
  await press("j");
  await act("close");
  await act("Settings");
  await p.check("#motion");
  await act("close");
  await p.reload();
  await act("Settings");
  assert(await p.isChecked("#motion"));
  await act("Controls");
  assert.equal(await p.locator("[data-action=bind4]").innerText(), "J");
  await act("resetKeys");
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
  console.log("Settings verified");
  await p.setViewportSize({ width: 1366, height: 768 });
  await act("training");
  for (let i = 0; i < 6; i++) await act("pick" + i);
  await act("pick0");
  await snap(p, "select");
  await act("start");
  // Use only keyboard events, including the public single-frame shortcut.
  await press("p");
  const frames = async (n: number) =>
    p.evaluate((count) => {
      for (let i = 0; i < count; i++) {
        window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyF" }));
        window.dispatchEvent(new KeyboardEvent("keyup", { code: "KeyF" }));
      }
    }, n);
  await p.keyboard.down("d");
  await p.keyboard.down("w");
  await frames(60);
  await p.keyboard.up("w");
  for (let i = 0; i < 3; i++) {
    await p.keyboard.press("n");
    await frames(9);
  }
  await p.keyboard.up("d");
  await p.getByText(/26 dmg · 3 hits/).waitFor({ timeout: 3000 });
  await snap(p, "triple");
  await press("h");
  await p.getByText(/0 dmg · 0 hits/).waitFor();
  await press("r");
  await press("t");
  await p.check("#boxes");
  await p.check("#arrows");
  await p.check("#shield");
  await p.selectOption("#dummy", "2");
  await p.selectOption("#attack", "3");
  await act("close");
  await press("p");
  await press("f");
  await press("p");
  await p.keyboard.down(".");
  await p.waitForTimeout(500);
  await snap(p, "training");
  await press("s");
  await p.keyboard.up(".");
  console.log("Training active");
  console.log(
    "Frame sample",
    await p.evaluate(async () => {
      const t = performance.now();
      for (let i = 0; i < 60; i++) await new Promise(requestAnimationFrame);
      return (60000 / (performance.now() - t)).toFixed(1) + " fps";
    }),
  );
  for (const k of ["a", "a", "d", "d", "m", "n", ",", "1", "Space", "h", "r"])
    await press(k);
  await p.mouse.wheel(0, 40);
  await press("Escape");
  await act("home");
  await act("cpu");
  await act("pick3");
  await p.selectOption("#level", "0");
  await act("start");
  await snap(p, "fight");
  console.log("CPU match active");
  await p.keyboard.down("w");
  await p.keyboard.down("d");
  await fight();
  await act("start");
  await p.waitForSelector("#gear");
  await press("Escape");
  await act("home");
  await act("Account");
  await act("local");
  await p.getByText(/1 game/).waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "Settings, viewport, training, CPU completion, rematch and CPU stats passed",
  );
} finally {
  server?.kill();
  await browser.close();
}
