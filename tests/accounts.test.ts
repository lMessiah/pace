import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("SQLite survives restart, rejects duplicate names, invalidates a logged out session", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "pace-db-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  async function start() {
    const proc = spawn(
      process.execPath,
      ["--import", "tsx", "server/index.ts"],
      {
        env: {
          ...process.env,
          PORT: "0",
          HOST: "127.0.0.1",
          NODE_ENV: "production",
          ORIGIN: "https://pace.test",
          DB_PATH: join(dir, "test.db"),
        },
      },
    );
    t.after(() => {
      proc.kill();
    });
    const [msg] = await once(proc.stdout, "data");
    const url = "http://127.0.0.1:" + String(msg).match(/port: (\d+)/)![1];
    assert.equal((await fetch(url + "/health")).status, 200);
    const api = (
      name: string,
      body = {},
      cookie = "",
      origin = "https://pace.test",
    ) =>
      fetch(url + "/api/" + name, {
        method: "POST",
        headers: { cookie, origin, "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    return { api, proc };
  }
  const first = await start();
  const creds = { username: "PlayTester", password: "only-for-testing" };
  assert.equal(
    (await first.api("register", creds, "", "https://invalid.test")).status,
    403,
  );
  const res = await first.api("register", creds);
  assert.equal(res.status, 200);
  const raw = res.headers.get("set-cookie")!;
  for (const field of ["HttpOnly", "Secure", "SameSite=Strict"])
    assert.ok(raw.includes(field));
  const cookie = raw.split(";")[0];
  assert.equal(
    (await first.api("register", { ...creds, username: "playtester" })).status,
    400,
  );
  await first.api(
    "cpu",
    { id: 2, won: true, stats: { dealt: 200, received: -1 } },
    cookie,
  );
  first.proc.kill();
  await once(first.proc, "exit");
  const { api } = await start();
  const me = await (await api("me", {}, cookie)).json();
  assert.equal(me.cpu.wins2, 1);
  assert.equal(me.cpu.dealt, 200);
  assert.ok(!me.cpu.received);
  assert.ok(!me.online.games);
  await api("logout", {}, cookie);
  assert.equal(await (await api("me", {}, cookie)).json(), null);
  assert.equal(
    (await api("login", { ...creds, password: "badpassword" })).status,
    401,
  );
  assert.equal((await api("login", creds)).status, 200);
});
