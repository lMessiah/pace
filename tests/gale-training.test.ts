import test from "node:test";
import assert from "node:assert/strict";
import { K } from "../shared/api";
import {
  create,
  step,
  presetRules,
  karasuId,
  tokiId,
  moves,
  kazeGaleForce,
} from "../shared/sim";
import { trainingContact } from "../client/training-dummy";

const cheats = {
  permanent: true,
  turbo: true,
  jumps: true,
  vampire: true,
  glass: true,
  combo: 2,
  gravity: 0.5,
};
function match(id: number, enabled = false) {
  const rules = presetRules(id === karasuId ? "challenge-master" : "standard");
  if (enabled) rules.cheats = cheats;
  const g = create(id, 1, !enabled, 1, 3, [0, 0], undefined, rules);
  g.phase = "fight";
  g.p[0].x = 200;
  g.p[1].x = 224;
  return g;
}

for (const id of [7, karasuId]) {
  test(`fighter ${id}: training registers Gale once, links up tilt, and excludes blocks`, () => {
    const g = match(id);
    const contacts = [];
    for (let t = 0; t < 25; t++) {
      step(g, t === 0 ? K.dash | K.shield : t === 5 ? K.attack | K.up : 0, 0);
      const event = trainingContact(g);
      if (event) contacts.push(event);
    }
    assert.deepEqual(
      contacts.map((e) => e.combo),
      [1, 2],
    );
    assert.equal(contacts[0].damage, id === 7 ? 3 : 2);
    assert.equal(
      contacts[0].advantage,
      kazeGaleForce.hitstun - kazeGaleForce.plantLag,
    );
    assert.equal(contacts[1].damage, g.p[0].stats.dealt);
    assert.equal(g.report.bestCombo[0], 2);
    const blocked = match(id);
    step(blocked, K.dash | K.shield, K.shield);
    step(blocked, 0, K.shield);
    assert.ok(blocked.events.some((e) => e.type === "galeBlock"));
    assert.equal(trainingContact(blocked)?.combo, undefined);
    assert.equal(trainingContact(blocked)?.damage, 0);
  });

  test(`fighter ${id}: boosted Gale retains its platform and uses Turbo and Vampire`, () => {
    const g = match(id, true),
      [f, o] = g.p;
    Object.assign(f, {
      hp: 50,
      y: 205,
      platform: -1,
      state: "dash",
      move: "gale",
      t: 4,
      left: 8,
    });
    Object.assign(o, { y: 205, platform: -1, state: "fall" });
    step(g, 0, 0);
    assert.equal(o.left, kazeGaleForce.hitstun * 2);
    assert.equal(f.hp, 50 + f.stats.dealt / 2);
    for (let t = 0; t < 25 && f.state !== "galePlant"; t++) step(g, 0, 0);
    assert.equal(f.t + f.left, kazeGaleForce.plantLag / 2);
    for (let t = 0; t < 10; t++) step(g, K.jump, 0);
    assert.equal(f.platform, -1);
    assert.equal(g.galePlatforms.length, 1);
  });
}

test("Gale as Karasu's third hit confirms Turbo Crescent and completes the return arc", () => {
  const g = match(karasuId, true),
    [f, o] = g.p;
  Object.assign(o, { combo: 2, state: "hit", left: 20 });
  step(g, K.dash | K.shield, 0);
  step(g, 0, 0);
  assert.equal(trainingContact(g)?.combo, 3);
  assert.ok(f.crescent);
  const { x, y } = f.crescent;
  for (let t = 0; t < 20 && o.combo === 3; t++) step(g, 0, 0);
  assert.equal(o.combo, 4);
  assert.equal(f.left, moves.crescent.recovery / 2);
  for (let t = 0; t < 20 && f.left; t++) step(g, 0, 0);
  assert.deepEqual([f.x, f.y], [x, y]);
});

for (const id of [7, karasuId, tokiId]) {
  test(`fighter ${id}: special picks inherit gravity, jumps, Glass Guard and hit modifiers`, () => {
    const g = match(id, true),
      f = g.p[0];
    Object.assign(f, { state: "fall", platform: -1, y: 160, jumps: 0, vy: 0 });
    step(g, 0, 0);
    assert.equal(f.vy, 0.15);
    for (let i = 0; i < 4; i++) {
      step(g, K.jump, 0);
      assert.ok(f.vy < -5);
      step(g, 0, 0);
    }
    const guard = match(id, true);
    for (let i = 0; i < 10; i++) step(guard, K.shield, K.attack);
    assert.ok(guard.p[0].broken > 0);
    const boosted = match(id, true),
      base = match(id);
    for (const duel of [base, boosted]) {
      duel.p[0].hp = 50;
      for (let t = 0; t < 12 && !duel.stop; t++) step(duel, K.attack, 0);
      assert.ok(duel.p[0].stats.dealt > 0);
    }
    assert.equal(boosted.p[0].hp, 50 + boosted.p[0].stats.dealt / 2);
    assert.equal(boosted.p[0].left, Math.ceil(base.p[0].left / 2));
    assert.equal(boosted.p[1].left, base.p[1].left * 2);
  });
}
