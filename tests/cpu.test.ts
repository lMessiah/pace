import test from "node:test";
import assert from "node:assert/strict";
import { bot } from "../shared/cpu";
import { create, step } from "../shared/sim";
import { K } from "../shared/api";

// Sample the first neutral decision, isolating preferences from opponent RNG.
function openings(id: number, level: number, distance: number, key: number) {
  const g = create(id, 1, false, 0);
  g.phase = "fight";
  const [f, o] = g.p;
  f.x = 200;
  g.tick = 100;
  f.state = o.state = "idle";
  f.platform = o.platform = 0;
  o.x = 200 + distance;
  o.y = f.y;
  let count = 0;
  for (let seed = 0; seed < 100; seed++) {
    const cpu = bot(level, seed * 7919, 0);
    const first = cpu(g, 0);
    if ((first || cpu(g, 0)) & key) count++;
  }
  return count;
}

test("signature choices become more frequent with mastery", () => {
  for (const [id, range, key] of [[8, 39, K.shield], [7, 60, K.dash], [0, 23, K.left]]) {
    const rates = [0, 1, 2, 3].map(level => openings(id, level, range, key));
    assert.ok(rates.every((n, i) => !i || n > rates[i - 1]), id + " " + rates);
  }
});

test("Kaze can close distance without automatically using rush", () => {
  const g = create(7, 1, false, 0);
  const cpu = bot(3, 42);
  let dashed = false, swung = false;
  for (let t = 0; t < 300; t++) {
    step(g, cpu(g, 0), 0);
    const f = g.p[0];
    if (f.state === "dash") dashed = true;
    if (f.state === "attack") {
      swung = true;
      assert.notEqual(f.move, "rush");
      break;
    }
  }
  assert.ok(dashed && swung);
});

test("a guest falls when Kaze leaves a shared Gale platform", () => {
  const g = create(7, 0, false, 0);
  g.phase = "fight";
  const surface = { owner: 0, x: 200, y: 120, w: 44 };
  g.galePlatforms.push(surface);
  const guest = g.p[1];
  guest.platform = g.platforms.length;
  g.platforms.push({ ...surface, kind: "gale" });
  guest.x = 220;
  guest.y = 120;
  guest.state = "idle";
  step(g, 0, 0);
  assert.equal(guest.platform, -1);
  step(g, 0, 0);
});

test("Iwa anticipates a descending approach before an aerial starts", () => {
  const g = create(8, 2, false, 0);
  g.phase = "fight";
  g.tick = 100;
  const [f, o] = g.p;
  Object.assign(f, { x: 200, y: 200, state: "idle", platform: 0 });
  Object.assign(o, { x: 255, y: 150, vx: -2, vy: 2, state: "fall", platform: -1 });
  function guards(level: number) {
    let count = 0;
    for (let seed = 0; seed < 100; seed++)
      if (bot(level, seed * 7919, 0)(g, 0) & K.shield) count++;
    return count;
  }
  assert.ok(guards(3) > guards(0) + 35);
  f.platform = -1;
  f.state = "fall";
  assert.ok(guards(3) > 55);
  g.ruleset.airShield = false;
  assert.equal(guards(3), 0);
});

test("every fighter takes more aerial approaches on Expert", () => {
  for (let id = 0; id < 9; id++) {
    // At this distance Kaze leads with a dash, then jumps out of it.
    function jumps(level: number) {
      let count = 0;
      for (let seed = 0; seed < 60; seed++) {
        const g = create(id, 1, false, 0);
        g.phase = "fight";
        g.tick = 100;
        const [f, o] = g.p;
        Object.assign(f, { x: 170, y: g.platforms[0].y, state: "idle", platform: 0 });
        Object.assign(o, { x: 252, y: f.y, state: "idle", platform: 0 });
        const cpu = bot(level, seed * 7919, 0);
        for (let t = 0; t < 12; t++) {
          const key = cpu(g, 0);
          if (key & K.jump) { count++; break; }
          step(g, key, 0);
        }
      }
      return count;
    }
    const expert = jumps(3), beginner = jumps(0);
    assert.ok(expert > beginner, `fighter ${id}: ${expert} vs ${beginner}`);
  }
});

test("guard reads respect observation delay and ignore attack startup", () => {
  function guards(id: number, seed: number, attack: boolean) {
    const g = create(id, 0, false, 0);
    g.phase = "fight";
    const [f, o] = g.p;
    Object.assign(f, { x: 200, y: 200, state: "idle", platform: 0 });
    Object.assign(o, { x: 235, y: 200, state: "idle", platform: 0 });
    const cpu = bot(3, seed);
    const frames: number[] = [];
    // Hold positions fixed to isolate the decision from actual collisions.
    for (let t = 0; t < 72; t++) {
      g.tick = 100 + t;
      o.state = attack && t % 20 < 10 ? "attack" : "idle";
      const key = cpu(g, 0);
      if (t < 12) assert.equal(key, 0);
      if (key === K.shield) frames.push(t);
    }
    return frames;
  }
  for (const id of [0, 1, 6, 8]) {
    let count = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const idle = guards(id, seed, false);
      assert.deepEqual(guards(id, seed, true), idle);
      count += idle.length;
    }
    assert.ok(count > 0);
  }
});

test("advanced openings vary retreats and platform holds, then re-engage", () => {
  function sample(level: number) {
    let high = 0, retreat = 0, waited = 0, attacked = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const g = create(4, 3, false, 0), cpu = bot(level, seed * 719);
      g.phase = "fight";
      const [f, rival] = g.p;
      f.x = 155;
      rival.x = 252;
      let perch = 0, idle = 0, paused = false, swung = false, backedOff = false;
      for (let t = 0; t < 200; t++) {
        step(g, cpu(g, 0), 0);
        if (t < 25) continue;
        if (f.platform > 0) perch++;
        backedOff ||= f.platform < 0 && f.vx < -.65 && f.x < 160;
        idle = f.state === "idle" ? idle + 1 : 0;
        paused ||= idle >= 7;
        swung ||= f.state === "attack";
      }
      high += Number(perch > 9);
      retreat += Number(backedOff);
      waited += Number(paused);
      attacked += Number(swung);
    }
    return { high, retreat, waited, attacked };
  }
  const normal = sample(1), hard = sample(2), expert = sample(3);
  assert.ok(expert.high > hard.high && hard.high > normal.high);
  assert.ok(expert.retreat > hard.retreat && hard.retreat > normal.retreat);
  assert.ok(expert.waited >= 10 && expert.waited < 55);
  assert.ok(expert.attacked >= 55 && hard.attacked >= 55);
});

test("Aki predicts jump-ins with Fudō more frequently at higher levels", () => {
  const counts = [0,1,2,3].map(level => {
    const g = create(1,3,true,1);
    g.p[1].x = g.p[0].x + 30;
    Object.assign(g.p[1], {vx:-1, vy:1, platform:-1, state:"fall", y:211});
    let count = 0;
    for (let seed = 1; seed <= 100; seed++)
      if (bot(level,seed,0)(g,0) === K.down) count++;
    return count;
  });
  assert.ok(counts.every((n,i) => !i || n > counts[i-1]), counts.join());
  assert.ok(counts[2] >= 50 && counts[3] >= 70, counts.join());
});
