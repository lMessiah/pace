import test from "node:test";
import assert from "node:assert/strict";
import { create, fairyId, hibikiId, step } from "../shared/sim";
import { K } from "../shared/api";
import { zenGardenStage } from "../shared/stage";

function duel(a: number, b = 4) {
  const g = create(a, b, true, zenGardenStage);
  g.p[0].x = 200;
  g.p[1].x = 220;
  return g;
}

test("all three Hibiki tilts extend hitstun, stack and clear on recovery", () => {
  for (const dir of [K.right, K.down, K.up]) {
    const strike = (id: number, stacks = 0) => {
      const g = duel(id);
      const victim = g.p[1];
      if (stacks)
        Object.assign(victim, {
          state: "hit",
          left: 50,
          combo: 5,
          slowStacks: stacks,
        });
      step(g, dir | K.attack, 0);
      for (let n = 0; n < 25 && !g.stop; n++) step(g, 0, 0);
      assert.ok(g.stop);
      return g;
    };
    const first = strike(hibikiId);
    assert.equal(first.p[1].left, Math.ceil(strike(4).p[1].left * 1.5));
    assert.equal(first.p[1].slowStacks, 1);
    const g = strike(hibikiId, 1);
    assert.equal(g.p[1].slowStacks, 2);
    assert.equal(g.p[0].stats.sixes, 1);
    for (let n = 0; n < 100; n++) step(g, 0, K.right);
    assert.equal(g.p[1].slowStacks, undefined);
  }
});

test("shield attack catches a jab and leaves time for a punish", () => {
  const g = duel(4, hibikiId);
  step(g, 0, K.shield);
  step(g, K.attack, K.shield | K.attack);
  for (let n = 0; n < 18; n++) step(g, 0, 0);
  assert.equal(g.p[0].state, "timeLock");
  assert.ok(g.p[0].left > 25);
  assert.equal(g.p[1].state, "idle");
  assert.equal(g.p[1].stats.counters, 1);
});

test("Kaede sparks persist through hitstop and expire seven frames later", () => {
  const g = duel(3);
  step(g, K.attack, K.shield);
  for (let n = 0; n < 20 && !g.stop; n++) step(g, 0, K.shield);
  assert.ok(g.stop);
  while (g.stop) step(g, 0, K.shield);
  assert.equal(g.p[1].electric, 7);
  for (let n = 0; n < 7; n++) step(g, 0, K.shield);
  assert.equal(g.p[1].electric, 0);
});

test("Fairy float shortcuts preserve the air jump and cannot cancel aerial recovery", () => {
  for (const mode of [K.floatDouble, K.floatHold]) {
    const g = duel(fairyId),
      f = g.p[0];
    for (let n = 0; n < 15; n++)
      step(g, mode | (n === 2 && mode === K.floatDouble ? 0 : K.jump), 0);
    assert.ok(f.floatFrames);
    assert.equal(f.jumps, 1);
    Object.assign(f, {
      state: "attack",
      move: "nair",
      t: 7,
      left: 15,
      connected: true,
      jumps: 0,
    });
    Object.assign(g.p[1], { state: "hit", left: 25, combo: 1 });
    step(g, 0, 0);
    step(g, K.attack | K.jump, 0);
    assert.equal(f.move, "nair");
    assert.equal(f.left, 13);
    assert.equal(f.jumps, 0);
  }
});

test("Hibiki jabs and aerials add half a stack without extra stun", () => {
  for (const airborne of [false, true]) {
    const strike = (id: number, stacks = 0) => {
      const g = duel(id);
      const [f, victim] = g.p;
      if (airborne) Object.assign(f, {platform: -1, state: "fall", y: f.y - 12});
      if (stacks) Object.assign(victim, {state: "hit", left: 50, slowStacks: stacks});
      step(g, K.attack, 0);
      for (let n = 0; n < 25 && !g.stop; n++) step(g, 0, 0);
      assert.ok(g.stop);
      assert.equal(f.move, airborne ? "nair" : "jab");
      return victim;
    };
    const first = strike(hibikiId);
    assert.equal(first.slowStacks, 0.5);
    assert.equal(first.left, strike(4).left);
    assert.equal(strike(hibikiId, 1).slowStacks, 1.5);
    assert.equal(strike(hibikiId, 3).slowStacks, 3);
  }
});
