import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import WebSocket from "ws";
import {
  Timeline,
  lead,
  reconcile,
  type Packet,
  protocol,
  rollbackWindow,
  type Snapshot,
} from "../shared/transport";
import { create } from "../shared/sim";
import { K, standardRules } from "../shared/api";

function moonwell() {
  const g = create(0, 1, true, 2);
  g.p.forEach((f, i) => {
    f.platform = 2;
    f.x = 86 + i * 22;
    f.y = g.platforms[2].y;
  });
  return g;
}

// Scripted DI then jump, aerial and fast-fall. Each frame is numbered by
// play time, independent of how long the packet takes to arrive.
function mask(frame: number, i: number) {
  if (i === 0) {
    if (frame === 15) return K.attack;
    if (frame >= 80 && frame < 94) return K.jump;
    if (frame === 96) return K.attack | K.right;
    if (frame >= 108 && frame < 150) return K.down;
    if (frame === 175) return K.jump;
    if (frame === 197) return K.down;
  } else {
    if (frame >= 19 && frame < 27) return K.up | K.right;
    if (frame === 78 || frame === 95) return K.jump;
    if (frame === 101) return K.attack | K.up;
    if (frame >= 125 && frame < 160) return K.down;
  }
  return 0;
}
const wireCopy = <T>(obj: T): T => JSON.parse(JSON.stringify(obj));
for (const rtt of [0, 40, 80, 120, 180]) {
  test(
    "Moving platform combat and reconciliation, 0 vs " +
      rtt +
      "ms RTT with bidirectional jitter",
    () => {
      const server = new Timeline(moonwell(), 1);
      const reference = new Timeline(moonwell(), 1);
      const upstream: { when: number; i: number; p: Packet }[] = [];
      const downstream: { when: number; i: number; s: Snapshot }[] = [];
      const history: Packet[][] = [[], []];
      let lastInput = 0,
        lastSync = 0;
      const clients = [
        new Timeline(moonwell(), 1),
        new Timeline(moonwell(), 1),
      ];
      const states = new Set<string>();
      const movement = new Set<number>();
      let vx = 0,
        vy = 0,
        sawFast = false,
        sawDI = false;
      for (let n = 0; n < 240; n++) {
        for (const i of [0, 1]) {
          const frame = n + lead;
          const p = { seq: n, frame, mask: mask(frame, i) };
          history[i].push(p);
          reference.enqueue(i, p);
          const jitterBurst = rtt === 180 && n % 41 === 0 ? 4 : 0;
          const delay = Math.max(
            0,
            Math.round(rtt * 0.03) + (n % 3) - 1 + jitterBurst,
          );
          if (i) lastInput = Math.max(lastInput, n + delay);
          upstream.push({ when: i ? lastInput : n, i, p });
        }
        while (upstream.some((m) => m.when <= n)) {
          const [m] = upstream.splice(
            upstream.findIndex((m) => m.when <= n),
            1,
          );
          assert.ok(server.enqueue(m.i, m.p));
        }
        server.advance();
        reference.advance();
        const g = server.game;
        assert.deepEqual(g, reference.game);
        movement.add(g.platforms[2].y);
        for (const f of g.p) {
          states.add(f.state);
          if (f.fast) sawFast = true;
        }
        if (g.p[1].state === "hit") {
          vx = Math.max(vx, g.p[1].vx);
          vy = Math.min(vy, g.p[1].vy);
          if (g.p[1].diX || g.p[1].diY) sawDI = true;
        }
        if (n % 3 === 0 || g.events.length) {
          lastSync = Math.max(
            lastSync,
            n + Math.max(0, Math.round(rtt * 0.03) + (n % 5) - 2),
          );
          for (const i of [0, 1]) {
            // Compare at the exact authoritative frame before prediction.
            // Also covers transient blade poses and early jump counters.
            const checkpoint = wireCopy(server.snapshot(i));
            const restored = reconcile(checkpoint, i, history[i], g.tick);
            assert.deepEqual(restored.game, wireCopy(g));
            downstream.push({
              when: i ? lastSync : n,
              i,
              s: checkpoint,
            });
          }
        }
        while (downstream.some((m) => m.when <= n)) {
          const [m] = downstream.splice(
            downstream.findIndex((m) => m.when <= n),
            1,
          );
          clients[m.i] = reconcile(m.s, m.i, history[m.i], n + lead);
        }
      }
      assert.ok(movement.size > 50);
      assert.ok(server.game.p[0].stats.dealt > 0);
      assert.ok(vx > 0 && vy < 0, "angled knockback");
      assert.ok(sawDI);
      assert.ok(sawFast);
      for (const state of ["attack", "hit", "squat", "rise", "fall"])
        assert.ok(states.has(state), state);
      assert.ok(server.maxRollback <= rollbackWindow);
      if (rtt === 180) assert.ok(server.rollbackCount > 0);
      for (const client of clients) {
        while (client.game.tick < server.game.tick) client.advance();
        while (server.game.tick < client.game.tick) server.advance();
        assert.deepEqual(wireCopy(client.game), wireCopy(server.game));
      }
    },
  );
}
test("Reject backdating, future flooding, invalid masks and duplicates", () => {
  const t = new Timeline(create(0, 1), 2);
  for (const [seq, frame, mask] of [
    [1, 0, 1],
    [2, 18, 0],
    [3, 1, 2048],
    [4, 1, -1],
    [5, 1, 1.5],
  ])
    assert.ok(!t.enqueue(0, { seq, frame, mask }));
  assert.ok(t.enqueue(0, { seq: 1, frame: 1, mask: 2 }));
  assert.ok(!t.enqueue(0, { seq: 1, frame: 2, mask: 2 }));
  assert.ok(!t.enqueue(0, { seq: 2, frame: 1, mask: 1 }));
});
test("Late inputs rewind and replay the shared simulation inside eight frames", () => {
  const rolled = new Timeline(create(0, 1, false, 2), 3);
  const reference = new Timeline(create(0, 1, false, 2), 3);
  assert.ok(reference.enqueue(0, { seq: 1, frame: 6, mask: K.right }));
  assert.ok(reference.enqueue(0, { seq: 2, frame: 10, mask: 0 }));
  assert.ok(reference.enqueue(1, { seq: 1, frame: 9, mask: K.jump }));
  for (let n = 0; n < 12; n++) rolled.advance();
  assert.ok(rolled.enqueue(0, { seq: 1, frame: 6, mask: K.right }));
  assert.ok(rolled.enqueue(0, { seq: 2, frame: 10, mask: 0 }));
  assert.ok(rolled.enqueue(1, { seq: 1, frame: 9, mask: K.jump }));
  assert.equal(rolled.game.tick, 12);
  assert.equal(rolled.rollbackCount, 3);
  assert.equal(rolled.maxRollback, 7);
  assert.equal(rolled.lastRollback, 4);
  while (rolled.game.tick < 20) rolled.advance();
  while (reference.game.tick < 20) reference.advance();
  assert.deepEqual(rolled.game, reference.game);
  assert.ok(!rolled.enqueue(0, { seq: 3, frame: 12, mask: K.left }));
});
test(
  "Live room join, disconnect/resume, cleanup x24",
  { timeout: 120000 },
  async (t) => {
    const child = spawn(
      process.execPath,
      ["--import", "tsx", "server/index.ts"],
      {
        env: {
          ...process.env,
          PORT: "0",
          HOST: "127.0.0.1",
          NODE_ENV: "test",
          DB_PATH: ":memory:",
          ORIGIN: "http://pace.test",
        },
        stdio: ["ignore", "pipe", "inherit"],
      },
    );
    t.after(() => {
      child.kill();
    });
    const [data] = await once(child.stdout, "data");
    const port = String(data).match(/port: (\d+)/)![1];
    async function join(code = "", key = "", version = protocol) {
      const ws = new WebSocket("ws://127.0.0.1:" + port + "/play", {
        origin: "http://pace.test",
      });
      const queue: any[] = [];
      ws.on("message", (raw) => queue.push(JSON.parse(raw.toString())));
      async function read() {
        if (!queue.length) await once(ws, "message");
        return queue.shift();
      }
      await once(ws, "open");
      ws.send(JSON.stringify({ type: "join", code, key, protocol: version }));
      return { ws, seat: await read(), read };
    }
    async function leave(ws: WebSocket) {
      ws.send('{"type":"leave"}');
      await once(ws, "close");
    }
    assert.match((await join("", "", 1)).seat.error, /Reload/);
    for (let n = 0; n < 24; n++) {
      const a = await join();
      const { code } = await a.read();
      let b = await join(code);
      assert.equal(b.seat.i, 1);
      const { key } = b.seat;
      if (n === 0) {
        await a.read();
        await b.read();
      let roomRules={...standardRules};
      const select = async (ws: WebSocket, stage: number, ready: boolean, bestOf: 3 | 5 = 3, costume = 0) => {
          if(ws===a.ws&&bestOf!==roomRules.bestOf)roomRules={...roomRules,preset:"custom",hp:[150,80],shield:false,bestOf};
          ws.send(JSON.stringify({ type: "select", stage, id: 1, ready, bestOf, costume, ruleset:roomRules }));
          const state = await a.read();
          assert.deepEqual(state, await b.read());
          return state;
        };
        a.ws.send(
          JSON.stringify({ type: "select", stage: 16, id: 1, ready: true, bestOf: 3, costume: 0 }),
        );
        a.ws.send(
          JSON.stringify({ type: "select", stage: 2, id: 9, ready: true, bestOf: 3, costume: 0 }),
        );
        // A ping marks the point after both invalid updates.
        a.ws.send(JSON.stringify({ type: "ping", at: 9 }));
        assert.deepEqual(await a.read(), { type: "pong", at: 9 });
        assert.equal((await select(b.ws, 2, false)).stage, 0);
        assert.deepEqual((await select(b.ws, 0, true, 3, 3)).ready, [false, true]);
        const changed = await select(a.ws, 2, false, 5, 2);
        assert.deepEqual(changed.ready, [false, true]);
        assert.equal(changed.stage, 2);
        assert.deepEqual(changed.ruleset.hp,[150,80]);assert.equal(changed.ruleset.shield,false);
        const launched = await select(a.ws, 2, true, 5, 2);
        assert.equal(launched.playing, true);
        assert.equal(launched.bestOf, 5);
        assert.deepEqual(launched.ruleset.hp,[150,80]);assert.equal(launched.ruleset.shield,false);
        assert.deepEqual(launched.costumes, [2, 3]);
        const start = await b.read();
        assert.equal(start.type, "sync");
        assert.equal(start.game.stage, 2);
        assert.equal(start.game.bestOf, 5);
        assert.deepEqual(start.game.costumes, [2, 3]);
        assert.deepEqual(
          start.game.platforms,
          create(1, 1, false, 2).platforms,
        );
        while ((await b.read()).game.tick < 3) {}
      }
      b.ws.terminate();
      b = await join(code, key);
      assert.equal(b.seat.i, 1);
      if (n === 0) {
        const resumed = await b.read();
        assert.equal(resumed.stage, 2);
        assert.equal(resumed.playing, true);
        const sync = await b.read();
        assert.equal(sync.game.stage, 2);
        assert.ok(sync.game.tick >= 3);
        b.ws.send(
          JSON.stringify({
            type: "input",
            match: sync.match,
            seq: 1,
            frame: sync.game.tick,
            mask: K.left,
          }),
        );
        const correction = await b.read();
        assert.equal(correction.type, "sync");
        assert.equal(correction.rollbackCount, 1);
        assert.ok(correction.lastRollback >= 1);
      }
      await leave(b.ws);
      await leave(a.ws);
      const expired = await join(code);
      assert.equal(expired.seat.error, "Room not found");
    }
  },
);

test("Uncommitted players cannot inspect future enemy inputs", () => {
  const t = new Timeline(create(0, 1), 2);
  t.enqueue(0, { seq: 1, frame: 2, mask: 2 });
  assert.equal(t.snapshot(1).pending[0].length, 0);
  t.enqueue(1, { seq: 1, frame: 2, mask: 1 });
  assert.equal(t.snapshot(1).pending[0].length, 1);
  assert.equal(t.enqueue(1, { seq: 2, frame: 1, mask: 1 }), false);
});

test("airborne combo hitstun does not become a dash after rollback", () => {
  const server = new Timeline(moonwell(), 2);
  Object.assign(server.game.p[0], {
    x: 170,
    y: 100,
    platform: -1,
    state: "hit",
    combo: 3,
    left: 18,
  });
  const first = { frame: 1, seq: 1, mask: K.left };
  const release = { frame: 2, seq: 2, mask: 0 };
  const second = { frame: 3, seq: 3, mask: K.left };
  assert.ok(server.enqueue(0, first));
  server.advance();
  assert.equal(server.game.p[0].combo, 3);
  const checkpoint = wireCopy(server.snapshot(0));
  const predicted = reconcile(checkpoint, 0, [release, second], 5);
  assert.ok(server.enqueue(0, release));
  assert.ok(server.enqueue(0, second));
  for (let n = 0; n < 4; n++) server.advance();
  assert.equal(server.game.p[0].state, "hit");
  assert.equal(server.game.p[0].invuln, 0);
  assert.deepEqual(wireCopy(predicted.game), wireCopy(server.game));
});

test("late steering replays Rei's air and Ren's ground reversals identically", () => {
  const match = () => {
    const g = create(0, 2, true, 1);
    g.p[0].platform = -1;
    g.p[0].y -= 60;
    return new Timeline(g, 3);
  };
  const predicted = match(), reference = match();
  for (const timeline of [reference, predicted]) {
    for (const seat of [0, 1] as const) {
      assert.ok(timeline.enqueue(seat, {seq: 1, frame: 1, mask: K.right}));
      assert.ok(timeline.enqueue(seat, {seq: 2, frame: 4, mask: K.left}));
    }
    while (timeline.game.tick < 7) timeline.advance();
    if (timeline === reference) {
      assert.ok(reference.game.p.every(f => f.vx < 0));
      for (let i = 0; i < 7; i++) predicted.advance();
    }
  }
  assert.equal(predicted.rollbackCount, 4);
  assert.deepEqual(predicted.game, reference.game);
});
