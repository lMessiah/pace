import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import argon2 from "argon2";
import type { Express, Request } from "express";
import { roster, hibikiId, fairyId } from "../shared/sim";

const file = process.env.DB_PATH || "data/pace.db";
mkdirSync(dirname(file), { recursive: true });
const db = new DatabaseSync(file);
db.exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;");
const version = Number(db.prepare("PRAGMA user_version").get()!.user_version);
if (version > 2) throw Error("Database requires a newer release of Pace");
if (!version)
  db.exec(`
BEGIN;
CREATE TABLE users(name TEXT PRIMARY KEY COLLATE NOCASE,password TEXT NOT NULL,cpu TEXT NOT NULL DEFAULT '{}',online TEXT NOT NULL DEFAULT '{}');
CREATE TABLE sessions(token TEXT PRIMARY KEY,name TEXT REFERENCES users(name),expires INTEGER NOT NULL);
CREATE INDEX expiry ON sessions(expires);
PRAGMA user_version=2;
COMMIT;`);

if (version === 1) {
  // Preserve all v1 stats for offline inspection. Fighter IDs now identify
  // different characters, so only comparable lifetime counters carry forward.
  const transfer = (raw: string) => {
    const stats = JSON.parse(raw);
    const counters =
      "games wins streak best dealt received sword combos blocks breaks techs".split(
        " ",
      );
    return JSON.stringify(
      Object.fromEntries(counters.map((key) => [key, stats[key]])),
    );
  };
  db.exec("BEGIN IMMEDIATE");
  try {
    db.exec("CREATE TABLE stats_v1 AS SELECT name,cpu,online FROM users");
    const save = db.prepare("UPDATE users SET cpu=?, online=? WHERE name=?");
    for (const row of db.prepare("SELECT * FROM stats_v1").iterate()) {
      save.run(
        transfer(String(row.cpu)),
        transfer(String(row.online)),
        row.name,
      );
    }
    db.exec("PRAGMA user_version=2; COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

db.exec("CREATE TABLE IF NOT EXISTS pilot_keys(name TEXT PRIMARY KEY COLLATE NOCASE REFERENCES users(name), code TEXT NOT NULL)");
export const token = () => randomBytes(32).toString("hex");
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const cookie = (r: { headers: { cookie?: string } }) =>
  digest(
    r.headers.cookie?.match(/(?:^|; *)pace=([a-f0-9]{64})(?:;|$)/)?.[1] || "",
  );
export function identity(r: { headers: { cookie?: string } }) {
  return db
    .prepare("SELECT name FROM sessions WHERE token=? AND expires>?")
    .get(cookie(r), Date.now())?.name as string | undefined;
}
setInterval(
  () => db.prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now()),
  3600000,
).unref();
function profile(name?: string) {
  if (!name) return null;
  const row = db
    .prepare("SELECT cpu,online FROM users WHERE name=?")
    .get(name)!;
  return {
    username: name,
    ...(name.toLowerCase()==="dev_n" ? {
      takeover: db.prepare("SELECT code FROM pilot_keys WHERE name=?").get(name)?.code ?? "KeyT"
    } : {}),
    cpu: JSON.parse(String(row.cpu)),
    online: JSON.parse(String(row.online)),
  };
}

export function record(
  name: string,
  mode: "online" | "cpu",
  id: number,
  won: boolean,
  stats: Record<string, number>,
) {
  const totals = profile(name)![mode];
  function add(key: string, n: number) {
    totals[key] = (totals[key] || 0) + n;
  }
  if (won && stats.received === 0) add("perfects", 1);
  add("games", 1);
  add("games" + id, 1);
  add("wins", +won);
  add("wins" + id, +won);
  totals.streak = won ? (totals.streak || 0) + 1 : 0;
  totals.best = Math.max(totals.best || 0, totals.streak);
  for (const key of "dealt received sword combos sixes tens counters closeWins sweet escapes blocks breaks techs".split(
    " ",
  )) {
    const n = stats[key];
    if (Number.isInteger(n) && n >= 0 && n <= 1000000) add(key, n);
  }
  db.prepare("UPDATE users SET " + mode + "=? WHERE name=?").run(
    JSON.stringify(totals),
    name,
  );
}

const limits = new Map<string, number>();
setInterval(() => limits.clear(), 60000).unref();
export function limited(ip: string, max: number) {
  const n = 1 + (limits.get(ip) || 0);
  limits.set(ip, n);
  return n > max;
}
let busy = 0;
export function accounts(app: Express) {
  app.post("/api/:action", async (req: Request, res) => {
    const a = req.params.action;
    const name = identity(req);
    const fail = (msg: string, status = 400) =>
      res.status(status).json({ error: msg });
    const ip = req.ip || "";
    if (limited(ip, 180)) {
      fail("Try again in a minute", 429);
      return;
    }
    const options = {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict" as const,
      path: "/",
    };
    const forget = () =>
      db.prepare("DELETE FROM sessions WHERE token=?").run(cookie(req));
    const { username, password, id, won, stats } = req.body || {};
    if (a === "me") res.json(profile(name));
    else if (a === "takeover") {
      if (!name || name.toLowerCase() !== "dev_n") return fail("Unavailable",403);
      const code=req.body?.code;
      if(typeof code!=="string" || !/^Key[A-Z]$/.test(code)) return fail("Invalid key");
      db.prepare("INSERT OR REPLACE INTO pilot_keys(name,code) VALUES (?,?)").run(name,code);
      res.json(profile(name));
    } else if (a === "logout") {
      forget();
      res.clearCookie("pace", options).json(null);
    } else if (
      a === "cpu" &&
      name &&
      Number.isInteger(id) &&
      id >= 0 &&
      (id < roster.length || id === fairyId || id === hibikiId) &&
      typeof won === "boolean" &&
      stats &&
      typeof stats === "object" &&
      !Array.isArray(stats)
    ) {
      record(name, "cpu", id, won, stats);
      res.json(profile(name));
    } else if (a === "login" || a === "register") {
      if (limited("auth" + ip, 15) || busy >= 4) {
        fail("Try again in a minute", 429);
        return;
      }
      if (
        typeof username !== "string" ||
        !/^[a-zA-Z0-9_]{3,16}$/.test(username) ||
        typeof password !== "string" ||
        password.length < 8 ||
        password.length > 128
      ) {
        fail(
          "Use 3–16 letters, numbers or underscores and an 8–128 character password.",
        );
        return;
      }
      busy++;
      try {
        let user = username;
        if (a === "register") {
          const hash = await argon2.hash(password, { type: argon2.argon2id });
          if (
            !db
              .prepare(
                "INSERT OR IGNORE INTO users(name,password) VALUES (?,?)",
              )
              .run(username, hash).changes
          ) {
            fail("Username taken");
            return;
          }
        } else {
          const row = db
            .prepare("SELECT name,password FROM users WHERE name=?")
            .get(username);
          if (!row || !(await argon2.verify(String(row.password), password))) {
            fail("Invalid credentials", 401);
            return;
          }
          user = String(row.name);
        }
        forget();
        const value = token(),
          maxAge = 86400000 * 14;
        db.prepare("INSERT INTO sessions VALUES (?,?,?)").run(
          digest(value),
          user,
          Date.now() + maxAge,
        );
        res.cookie("pace", value, { ...options, maxAge }).json(profile(user));
      } finally {
        busy--;
      }
    } else fail("Request rejected");
  });
}
