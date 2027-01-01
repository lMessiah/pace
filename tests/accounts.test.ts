import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";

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
  async function stop(proc: ReturnType<typeof spawn>) {
    if (proc.exitCode !== null) return;
    const exited = new Promise<void>((resolve) => proc.once("close", () => resolve()));
    proc.kill();
    await exited;
  }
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
    {
      id: 2,
      won: true,
      stats: { dealt: 200, received: -1, sweet: 3, escapes: 1, spear: 9 },
    },
    cookie,
  );
  await first.api("cpu", {id: 13, won: true, stats: {received: 0, sixes: 2, tens: 1}}, cookie);
  await stop(first.proc);
  const { api, proc } = await start();
  const me = await (await api("me", {}, cookie)).json();
  assert.equal(me.cpu.perfects, 1);
  assert.equal(me.cpu.sixes, 2);
  assert.equal(me.cpu.tens, 1);
  assert.equal(me.cpu.wins2, 1);
  assert.equal(me.cpu.dealt, 200);
  assert.equal(me.cpu.sweet, 3);
  assert.equal(me.cpu.escapes, 1);
  assert.equal(me.cpu.spear, undefined);
  assert.equal(
    (await api("cpu", { id: 9, won: true, stats: {} }, cookie)).status,
    400,
  );
  assert.ok(!me.cpu.received);
  assert.ok(!me.online.games);
  await api("logout", {}, cookie);
  assert.equal(await (await api("me", {}, cookie)).json(), null);
  assert.equal(
    (await api("login", { ...creds, password: "badpassword" })).status,
    401,
  );
  const login = await api("login", creds);
  assert.equal(login.status, 200);
  const nextCookie = login.headers.get("set-cookie")!.split(";")[0];
  await stop(proc);

  // The original database used the same tables, with different JSON keys.
  const db = new DatabaseSync(join(dir, "test.db"));
  const legacy = {
    games: 7,
    wins: 4,
    dealt: 1100,
    games0: 5,
    wins0: 3,
    games5: 2,
    wins5: 1,
    caught: 6,
    spear: 2,
    best: 4,
  };
  db.prepare("UPDATE users SET cpu=?, online=?").run(
    JSON.stringify(legacy),
    JSON.stringify({ games: 3, games1: 3, blocks: 22, hook: 8 }),
  );
  db.exec("PRAGMA user_version=1");
  db.close();
  const migrated = await start();
  const profile = await (await migrated.api("me", {}, nextCookie)).json();
  assert.deepEqual(profile.cpu, { games: 7, wins: 4, dealt: 1100, best: 4 });
  assert.deepEqual(profile.online, { games: 3, blocks: 22 });
  const current = await (
    await migrated.api(
      "cpu",
      { id: 0, won: true, stats: { sweet: 2 } },
      nextCookie,
    )
  ).json();
  assert.equal(current.cpu.wins0, 1);
  assert.equal(current.cpu.wins, 5);
  assert.equal(current.cpu.sweet, 2);
  const check = new DatabaseSync(join(dir, "test.db"), { readOnly: true });
  assert.equal(check.prepare("PRAGMA user_version").get()?.user_version, 2);
  assert.deepEqual(
    JSON.parse(String(check.prepare("SELECT cpu FROM stats_v1").get()?.cpu)),
    legacy,
  );
  check.close();
  assert.equal((await migrated.api("takeover",{code:"KeyL"},nextCookie)).status,403);
  const dev=await migrated.api("register",{...creds,username:"dev_n"});
  const devCookie=dev.headers.get("set-cookie")!.split(";")[0];
  assert.equal((await dev.json()).takeover,"KeyT");
  assert.equal((await migrated.api("takeover",{code:"KeyL"},devCookie)).status,200);
  assert.equal((await (await migrated.api("me",{},devCookie)).json()).takeover,"KeyL");
});
