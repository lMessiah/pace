import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import WebSocket from "ws";
import { Timeline, lead, reconcile, type Packet } from "../shared/transport";
import { create } from "../shared/sim";
import { K } from "../shared/api";

for (const rtt of [0, 40, 80, 120, 180]) {
  test(
    "Clank fairness and reconciliation, 0 vs " + rtt + "ms RTT plus jitter",
    () => {
      for (const delta of [-1, 0, 1]) {
        const g = create(0, 0, true);
        g.p[1].x = g.p[0].x + 24;
        const server = new Timeline(g, 1);
        const wire: { when: number; i: number; p: Packet }[] = [];
        const local: Packet[] = [];
        let predicted = new Timeline(structuredClone(g), 1);
        let saw = false,
          last = 0;
        for (let n = 0; n < 65; n++) {
          for (const i of [0, 1]) {
            const frame = n + lead;
            const mask =
              frame === 12
                ? K.sword
                : frame === 26 + (i ? delta : 0)
                  ? K.spear
                  : 0;
            const p = { seq: n, frame, mask };
            if (i) local.push(p);
            const delay = i
              ? Math.max(0, Math.round(rtt * 0.03) + (n % 3) - 1)
              : 0;
            if (i) last = Math.max(last, n + delay);
            wire.push({ when: i ? last : n, i, p });
          }
          while (wire.some((m) => m.when <= n)) {
            const [m] = wire.splice(
              wire.findIndex((m) => m.when <= n),
              1,
            );
            assert.ok(server.enqueue(m.i, m.p));
          }
          server.advance();
          if (g.p[0].state === "clank") saw = true;
          if (n % 3 === 0)
            predicted = reconcile(
              structuredClone(server.snapshot(1)),
              1,
              local,
              n + lead,
            );
          else predicted.advance();
        }
        assert.ok(saw);
        assert.equal(g.p[0].stats.clanks, Number(delta === 1));
        assert.equal(g.p[1].stats.clanks, Number(delta === -1));
        while (g.tick < predicted.game.tick) server.advance();
        assert.deepEqual(predicted.game, g);
      }
    },
  );
}
test("Reject backdating, future flooding, invalid masks and duplicates", () => {
  const t = new Timeline(create(0, 1), 2);
  for (const [seq, frame, mask] of [
    [1, 0, 1],
    [2, 18, 0],
    [3, 1, 256],
    [4, 1, -1],
    [5, 1, 1.5],
  ])
    assert.ok(!t.enqueue(0, { seq, frame, mask }));
  assert.ok(t.enqueue(0, { seq: 1, frame: 1, mask: 2 }));
  assert.ok(!t.enqueue(0, { seq: 1, frame: 2, mask: 2 }));
  assert.ok(!t.enqueue(0, { seq: 2, frame: 1, mask: 1 }));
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
    async function join(code = "", key = "") {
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
      ws.send(JSON.stringify({ type: "join", code, key }));
      return { ws, seat: await read(), read };
    }
    async function leave(ws: WebSocket) {
      ws.send('{"type":"leave"}');
      await once(ws, "close");
    }
    for (let n = 0; n < 24; n++) {
      const a = await join();
      const { code } = await a.read();
      let b = await join(code);
      assert.equal(b.seat.i, 1);
      const { key } = b.seat;
      b.ws.terminate();
      b = await join(code, key);
      assert.equal(b.seat.i, 1);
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
