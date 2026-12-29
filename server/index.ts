import express from "express";
import { createServer, type IncomingMessage } from "node:http";
import { randomInt } from "node:crypto";
import { networkInterfaces } from "node:os";
import { WebSocketServer, WebSocket } from "ws";
import { accounts, identity, limited, record, token } from "./db";
import { create, roster, normalizeRules } from "../shared/sim";
import { standardRules, type MatchRules } from "../shared/api";
import { Timeline, protocol } from "../shared/transport";
import { stages } from "../shared/stage";

const app = express(),
  server = createServer(app),
  dev = process.argv.includes("--dev"),
  lan = process.argv.includes("--lan");
function privateLanAddress() {
  return Object.values(networkInterfaces())
    .flatMap((items) => items || [])
    .find((item) => {
      if (item.family !== "IPv4" || item.internal) return false;
      const octets = item.address.split(".").map(Number);
      return (
        octets[0] === 10 ||
        (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
        (octets[0] === 192 && octets[1] === 168)
      );
    })?.address;
}
const bindHost = process.env.HOST ||
  (lan
    ? privateLanAddress()
    : "127.0.0.1");
if (lan && !bindHost) {
  throw new Error(
    "No private LAN IPv4 address found. Set HOST to the host computer's LAN address, for example HOST=192.168.1.20 npm run start:lan.",
  );
}
app.disable("x-powered-by");
if (process.env.TRUST_PROXY === "1") app.set("trust proxy", "loopback");
function allowed(r: IncomingMessage) {
  const origin = r.headers.origin;
  return (
    !!origin &&
    (process.env.ORIGIN
      ? origin === process.env.ORIGIN
      : origin ===
        (process.env.NODE_ENV === "production" ? "https://" : "http://") +
          r.headers.host)
  );
}
let draining = false;
if (process.env.PACE_RELEASE) {
  process.on("SIGUSR2", () => { draining = true; });
  process.on("SIGHUP", () => { draining = false; });
}
app.get("/health", (_r, res) => res.json({
  ok: true, release: process.env.PACE_RELEASE, connections: wss.clients.size, draining,
}));
app.use(
  "/api",
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (!allowed(req) || !req.is("application/json")) res.sendStatus(403);
    else next();
  },
  express.json({ limit: "8kb" }),
);
accounts(app);
app.use(((err, req, res, next) =>
  res
    .status(400)
    .json({ error: "Request failed" })) as express.ErrorRequestHandler);
if (dev) {
  const vite = await import("vite");
  app.use(
    (
      await vite.createServer({
        server: {
          middlewareMode: true,
          hmr: { server },
          fs: {
            deny: [
              ".env",
              ".env.*",
              "**/*.{db,db-*,sqlite,sqlite-*,pem,crt}",
              "**/.git/**",
              "**/data/**",
            ],
          },
        },
      })
    ).middlewares,
  );
} else app.use(express.static("dist"));

type Seat = {
  key: string;
  name?: string;
  id: number;
  costume: number;
  ready: boolean;
  socket?: WebSocket;
  expiry: number;
};
type Room = {
  code: string;
  stage: number;
  bestOf: 1 | 3 | 5;
  ruleset: MatchRules;
  seats: (Seat | null)[];
  line?: Timeline;
  match: number;
  touched: number;
};
const rooms = new Map<string, Room>();
function send(ws: WebSocket | undefined, obj: unknown) {
  if (ws?.readyState === WebSocket.OPEN) {
    if (ws.bufferedAmount > 131072) ws.terminate();
    else ws.send(JSON.stringify(obj));
  }
}
function broadcast(r: Room, obj: unknown) {
  for (const s of r.seats) send(s?.socket, obj);
}
function lobby(r: Room) {
  broadcast(r, {
    type: "lobby",
    code: r.code,
    stage: r.stage,
    bestOf: r.bestOf,
    ruleset: r.ruleset,
    costumes: r.seats.map((s) => s?.costume || 0),
    names: r.seats.map((s, i) => (s ? s.name || "Guest " + (i + 1) : "")),
    connected: r.seats.map((s) => !!s?.socket),
    ready: r.seats.map((s) => !!s?.ready),
    ids: r.seats.map((s) => s?.id || 0),
    playing: !!r.line,
  });
}
function sync(r: Room) {
  // Never disclose inputs that could still be countered on the same frame.
  if (r.line)
    r.seats.forEach((s, i) =>
      send(s?.socket, { type: "sync", ...r.line!.snapshot(i) }),
    );
}
function remove(r: Room, i: number) {
  r.seats[i] = null;
  r.line = undefined;
  if (!r.seats.some(Boolean)) rooms.delete(r.code);
  else {
    r.seats.forEach((s) => {
      if (s) s.ready = false;
    });
    lobby(r);
  }
}
const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
server.on("upgrade", (req, socket, head) => {
  if (draining || req.url !== "/play") {
    if (!dev) socket.destroy();
    return;
  }
  const ip =
    process.env.TRUST_PROXY === "1" &&
    ["127.0.0.1", "::1"].includes(req.socket.remoteAddress || "")
      ? String(req.headers["x-real-ip"])
      : req.socket.remoteAddress;
  if (!allowed(req) || limited("ws" + ip, 120) || wss.clients.size >= 512) {
    socket.destroy();
    return;
  }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
});
wss.on("connection", (ws, req) => {
  const name = identity(req);
  let room: Room | undefined,
    i = -1,
    window = Date.now(),
    count = 0,
    last = window;
  const heartbeat = setInterval(() => {
    if (!room || Date.now() - last > 7000) ws.terminate();
    else ws.ping();
  }, 3000);
  ws.on("pong", () => (last = Date.now()));
  ws.on("error", () => ws.terminate());
  ws.on("close", () => {
    clearInterval(heartbeat);
    const s = room?.seats[i];
    if (room && s?.socket === ws) {
      s.socket = undefined;
      s.expiry = Date.now() + 15000;
      lobby(room);
    }
  });
  const fail = (error: string) => {
    send(ws, { error });
    ws.close();
  };
  ws.on("message", (raw) => {
    if (ws.readyState !== WebSocket.OPEN) return;
    if (Date.now() - window > 1000) {
      window = Date.now();
      count = 0;
    }
    if (++count > 150) return ws.terminate();
    let m;
    try {
      m = JSON.parse(raw.toString());
    } catch {
      return ws.terminate();
    }
    if (!m || typeof m !== "object") return;
    if (!room) {
      if (m.type !== "join" || typeof m.code !== "string")
        return fail("Invalid request");
      if (m.protocol !== protocol || (process.env.PACE_RELEASE && m.release !== process.env.PACE_RELEASE))
        return fail("Game updated. Reload this tab.");
      let code = m.code;
      if (!code) {
        if (m.key) return fail("Reconnect expired");
        do {
          code = Array.from(
            { length: 6 },
            () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)],
          ).join("");
        } while (rooms.has(code));
        rooms.set(code, {
          code,
          stage: 0,
          bestOf: 3,
          ruleset: { ...standardRules },
          seats: [null, null],
          match: 0,
          touched: Date.now(),
        });
      }
      const r = rooms.get(code);
      if (!r) return fail("Room not found");
      if (m.key) {
        i = r.seats.findIndex((s) => s?.key === m.key && s?.name === name);
        if (i < 0) return fail("Reconnect expired");
        const s = r.seats[i]!;
        const old = s.socket;
        s.socket = ws;
        old?.terminate();
      } else {
        i = r.seats.indexOf(null);
        if (i < 0) return fail("Room full");
        if (name && r.seats.some((s) => s?.name === name))
          return fail("Use a different account");
        r.seats[i] = {
          key: token(),
          name,
          id: i,
          costume: 0,
          ready: false,
          socket: ws,
          expiry: 0,
        };
      }
      room = r;
      send(ws, { type: "seat", i, key: r.seats[i]!.key });
      lobby(r);
      sync(r);
      return;
    }
    const r = room,
      s = r.seats[i];
    if (!s || s.socket !== ws) return;
    if (m.type === "leave") {
      remove(r, i);
      ws.close();
    } else if (m.type === "ping") send(ws, { type: "pong", at: m.at });
    else if (
      m.type === "input" &&
      r.line &&
      r.line.match === m.match &&
      r.line.game.phase !== "over" &&
      r.seats.every((p) => p?.socket)
    ) {
      {
        const before = r.line.rollbackCount;
        if (r.line.enqueue(i, m) && r.line.rollbackCount !== before) sync(r);
      }
    } else if (
      m.type === "select" &&
      (!r.line || r.line.game.phase === "over") &&
      Number.isInteger(m.id) &&
      m.id >= 0 &&
      (m.id < roster.length || (m.id === 9 && r.ruleset.preset === "challenge-master")) &&
      Number.isInteger(m.stage) &&
      m.stage >= 0 &&
      m.stage < stages.length &&
      (m.bestOf === 1 || m.bestOf === 3 || m.bestOf === 5) && Number.isInteger(m.costume) && m.costume >= 0 && m.costume < 4
    ) {
      const requestedRules=normalizeRules(m.ruleset);
      if(requestedRules.bestOf!==m.bestOf) { send(ws,{type:"error",error:"Ruleset and match format disagree"}); return; }
      const sameRules=JSON.stringify(requestedRules)===JSON.stringify(r.ruleset);
      // Changing stage invalidates a rival's earlier consent, including
      // an in-flight ready message referencing a previous stage.
      if (i === 0 && m.stage !== r.stage) {
        r.stage = m.stage;
        if (r.seats[1]) r.seats[1].ready = false;
      }
      if (i === 0 && m.bestOf !== r.bestOf) {
        r.bestOf = m.bestOf;
        if (r.seats[1]) r.seats[1].ready = false;
      }
      if(i===0&&!sameRules){r.ruleset=requestedRules;r.bestOf=requestedRules.bestOf;if(r.seats[1])r.seats[1].ready=false;}
      s.id = m.id;
      s.costume = m.costume;
      // Seat 1 cannot choose these values and can still be looking at the
      // previous lobby snapshot when it presses Ready. Use the room's
      // authoritative stage/format for that seat.
      s.ready =
        m.ready === true &&
        (i === 1 || (m.stage === r.stage && m.bestOf === r.bestOf));
      if(i===1&&(!sameRules||m.bestOf!==r.bestOf))s.ready=false;
      r.touched = Date.now();
      if (r.seats.every((p) => p?.ready && p.socket)) {
        if (r.ruleset.preset === "challenge-master" && (Number(r.seats[0]!.id === 9) + Number(r.seats[1]!.id === 9) !== 1)) {
          r.seats.forEach((p) => { if (p) p.ready = false; });
          lobby(r);
          return;
        }
        const matchRules={...r.ruleset,seed:Math.min(0x7fffffff,r.ruleset.seed+r.match)};
        r.line = new Timeline(
          create(r.seats[0]!.id, r.seats[1]!.id, false, r.stage, r.bestOf, r.seats.map((p) => p!.costume), undefined, matchRules),
          ++r.match,
        );
        r.seats.forEach((p) => (p!.ready = false));
      }
      lobby(r);
      sync(r);
    }
  });
});

function frame() {
  const now = Date.now();
  for (const r of rooms.values()) {
    r.seats.forEach((s, i) => {
      if (s && !s.socket && s.expiry < now) remove(r, i);
    });
    if (now - r.touched > 900000) {
      rooms.delete(r.code);
      broadcast(r, { error: "Room expired" });
      r.seats.forEach((s) => s?.socket?.close());
      continue;
    }
    const t = r.line;
    if (!t || t.game.phase === "over" || !r.seats.every((s) => s?.socket))
      continue;
    r.touched = now;
    t.advance();
    const g = t.game;
    if (g.phase === "over") {
      r.seats.forEach((s, i) => {
        if (s?.name && g.ruleset.preset === "standard")
          try {
            record(s.name, "online", s.id, g.winner === i, g.p[i].stats);
          } catch {
            console.error("Failed to persist result");
          }
      });
      sync(r);
      lobby(r);
    } else if (g.tick % 3 === 0 || g.events.length) sync(r);
  }
}
let next = performance.now();
setInterval(() => {
  const now = performance.now();
  next = Math.max(next, now - 100);
  while (next <= now) {
    frame();
    next += 1000 / 60;
  }
}, 5);
server.listen(
  Number(process.env.PORT || 5173),
  bindHost,
  () => {
    const port = Number(process.env.PORT || 5173);
    console.log("Pace listening", server.address());
    if (lan) console.log(`LAN address: http://${bindHost}:${port}`);
  },
);
