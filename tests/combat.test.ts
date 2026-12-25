import { test } from "node:test";
import assert from "node:assert/strict";
import { create, step } from "../shared/sim.ts";
import { type Game } from "../shared/api.ts";
function duel(d = 20) {
  const g = create(0, 0, true);
  g.p[0].x = 200;
  g.p[1].x = 200 + d;
  return g;
}
function run(g: Game, n: number, a = 0, b = 0) {
  for (let i = 0; i < n; i++) step(g, a, b);
}

for (const [w, adv] of [
  [16, 8],
  [32, 0],
])
  test("block advantage " + adv, () => {
    const g = duel();
    run(g, w === 16 ? 6 : 12, w, 8);
    assert.equal(g.p[1].stats.blocks, 1);
    const ready = [0, 0];
    for (let i = 1; i < 65; i++) {
      step(g, 0, 0);
      g.p.forEach((f, j) => {
        if (!ready[j] && f.state === "idle") ready[j] = i;
      });
    }
    assert.ok(ready.every(Boolean));
    assert.equal(ready[0] - ready[1], adv);
    assert.equal(g.p[1].hp, 100);
    assert.equal(g.p[1].shield, 100);
  });
test("hook beats guard; sword beats spear up close", () => {
  let g = duel();
  run(g, 15, 64, 8);
  assert.equal(g.p[1].hp, 91);
  g = duel();
  run(g, 18, 16, 32);
  assert.equal(g.p[0].hp, 100);
  assert.equal(g.p[1].hp, 91);
});
test("weapon clash priority vs hook", () => {
  for (const w of [16, 32]) {
    const g = duel();
    run(g, w === 16 ? 4 : 2, w === 16 ? 0 : 32, w === 16 ? 64 : 0);
    run(g, 15, w, 64);
    assert.equal(g.p[0].hp, 100);
    assert.ok(g.p[1].hp < 100);
  }
});
test("bow ammo, cancel, charge, release through guard", () => {
  const g = duel(50);
  run(g, 65, 128, 8);
  assert.equal(g.p[0].charge, 60);
  step(g, 8, 8);
  assert.equal(g.p[0].ammo, 3);
  run(g, 6, 0, 8);
  run(g, 60, 128, 8);
  run(g, 10, 0, 8);
  assert.equal(g.p[1].hp, 79);
  assert.equal(g.p[0].ammo, 2);
});
test("catch swept projectile on impact frame, conserve ammo", () => {
  const g = duel(100);
  run(g, 60, 128);
  run(g, 10, 0, 64);
  assert.equal(g.p[1].stats.caught, 1);
  assert.equal(g.p[1].ammo, 4);
  assert.equal(g.p[0].ammo, 2);
  assert.equal(g.arrows.length, 0);
  assert.equal(g.p[1].hp, 100);
});
test("sword requires three presses and commits on third", () => {
  const g = duel();
  for (let n = 0; n < 36; n++) step(g, 2 | (n % 2 ? 0 : 16), 0);
  assert.equal(g.p[1].hp, 74);
  assert.equal(g.p[0].stats.swordUses, 3);
  assert.equal(g.p[0].stats.combos, 1);
  const h = duel();
  run(h, 60, 16);
  assert.equal(h.p[1].hp, 91);
});
test("420f shield penalty and 35% slowdown", () => {
  const g = duel();
  run(g, 252, 8);
  assert.equal(g.p[0].broken, 420);
  step(g, 1, 0);
  assert.equal(g.p[0].x, 198.99);
  run(g, 418, 8);
  assert.equal(g.p[0].broken, 1);
  step(g, 8, 0);
  assert.equal(g.p[0].shield, 100);
});
test("dash passes through, but can be hit", () => {
  const g = duel();
  step(g, 2, 16);
  step(g, 0, 16);
  run(g, 5, 2, 16);
  assert.equal(g.p[0].hp, 91);
  const h = duel();
  step(h, 2, 0);
  step(h, 0, 0);
  run(h, 12, 2);
  assert.ok(h.p[0].x > h.p[1].x);
});
test("clank ignores held attack and ties separate; JSON replay deterministic", () => {
  for (const [w, n, dmg] of [
    [16, 6, 12],
    [32, 12, 14],
    [64, 10, 10],
  ]) {
    const g = duel();
    run(g, n + 8, w, w);
    assert.equal(g.p[0].state, "clank");
    step(g, 0, 0);
    const h = JSON.parse(JSON.stringify(g));
    const tie = structuredClone(g);
    step(g, 128, 0);
    step(h, 128, 0);
    assert.deepEqual(g, h);
    assert.equal(g.p[1].hp, 100 - dmg);
    step(tie, 32, 64);
    assert.equal(tie.p[0].state, "recover");
    assert.equal(tie.p[1].hp, 100);
  }
});
test("tech needs fresh guard", () => {
  for (const held of [true, false]) {
    const g = duel();
    g.p[0].x = 419;
    g.p[1].x = 439;
    run(g, 14, 64, held ? 8 : 0);
    step(g, 0, 8);
    assert.equal(g.p[1].stats.techs, +!held);
  }
});
test("whiff cancel budget, no fast hook escape", () => {
  const g = duel(120);
  run(g, 25, 64);
  step(g, 32, 0);
  assert.equal(g.p[0].state, "hook");
  run(g, 6);
  step(g, 32, 0);
  assert.equal(g.p[0].state, "spear");
  run(g, 25);
  step(g, 16, 0);
  assert.equal(g.p[0].state, "spear");
});
test("first to two, sudden death, double KO replay", () => {
  const g = duel();
  g.training = false;
  g.timer = 1;
  step(g, 0, 0);
  assert.equal(g.phase, "fight");
  run(g, 6, 16);
  assert.equal(g.wins[0], 1);
  run(g, 220);
  assert.equal(g.p[1].hp, 100);
  g.p.forEach((f) => (f.hp = 1));
  g.arrows = [
    { owner: 0, x: 320, v: 5, damage: 7 },
    { owner: 1, x: 160, v: -5, damage: 7 },
  ];
  step(g, 0, 0);
  assert.equal(g.winner, -1);
  run(g, 220);
  g.timer = 1;
  g.p[1].hp = 90;
  run(g, 101);
  assert.equal(g.phase, "over");
  assert.equal(g.winner, 0);
});
test("seeded long stress sequence preserves bounds, ammo and finite damage", () => {
  const g = duel();
  let seed = 17;
  const next = () =>
    ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 24) & 247;
  for (let n = 0; n < 30000; n++) {
    step(g, next(), next());
    for (const f of g.p) {
      assert.ok(
        f.x >= 40 && f.x <= 440 && f.ammo >= 0 && f.hp <= 100 && f.hp > 0,
      );
      assert.equal(f.ammo, 3 + f.stats.caught - f.stats.fired);
      assert.ok(f.stats.dealt <= n * 30 + 30);
    }
  }
});

test("movement and attack can begin on the same tick", () => {
  const g = create(0, 0, true);
  const x = g.p[0].x;
  step(g, 2 | 16, 0);
  assert.equal(g.p[0].state, "sword");
  assert.ok(g.p[0].x > x);
});

test("sprint closes faster, guard size changes interception and zero arrows never fire", () => {
  const walk = duel(120),
    sprint = duel(120);
  run(walk, 10, 2);
  run(sprint, 10, 6);
  assert.equal(walk.p[0].x, 215.5);
  assert.equal(sprint.p[0].x, 223.5);
  for (const id of [2, 4]) {
    const g = create(0, id, true);
    g.p[1].x = g.p[0].x + 43;
    run(g, 9, 16, 8);
    assert.equal(g.p[1].stats.blocks, id === 2 ? 1 : 0);
  }
  const g = duel(180);
  for (let n = 0; n < 12; n++) {
    run(g, 12, 128);
    run(g, 12);
  }
  assert.equal(g.p[0].ammo, 0);
  assert.equal(g.p[0].stats.fired, 3);
});
