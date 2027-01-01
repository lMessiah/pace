import test from "node:test";
import assert from "node:assert/strict";
import { create, step, rules, roster, karasuId, tokiId, fairyId, hibikiId } from "../shared/sim";
import { K } from "../shared/api";

function finish(id: number, hp = 100, seat = 0) {
  const g = create(seat ? 1 : id, seat ? id : 1, false, 0);
  g.phase = "fight";
  g.p[seat].hp = hp;
  g.p[1 - seat].hp = 0;
  return g;
}

test("the winner finishes the last swing in slow motion while the loser fades", () => {
  const g = finish(0);
  const [f, loser] = g.p;
  Object.assign(f, { state: "attack", move: "forward", left: 10, t: 8, vx: 2 });
  step(g, 0, 0);
  assert.equal(g.phase, "end");
  const { t, x, vx } = f;
  const report = structuredClone(g.report);
  for (let k = 0; k < 4; k++) step(g, K.attack | K.jump, K.attack);
  assert.equal(f.t, t + 2);
  assert.equal(f.state, "attack");
  assert.ok(f.x > x && f.x < x + vx * 4);
  assert.equal(loser.state, "ko");
  assert.equal(loser.t, 4);
  for (let k = 4; k < rules.end - 1; k++) step(g, 0, 0);
  assert.deepEqual(g.report, report);
  assert.equal(f.state, "perfect");
  assert.equal(f.blade.tip.y, f.y + 2);
  assert.equal(g.wait, 1);
});

test("landing interrupts an aerial, braces for 20 frames and resumes the appropriate pose", () => {
  for (const hp of [99, 100]) {
    const g = finish(4, hp, 1);
    const f = g.p[1];
    Object.assign(f, { x: 340, y: 167, vy: 3, platform: -1, state: "attack", move: "fair", left: 22 });
    step(g, 0, 0);
    assert.equal(f.state, "attack");
    for (let n = 0; n < 15 && f.platform < 0; n++) step(g, 0, 0);
    assert.equal(f.y, 179);
    assert.equal(f.state, "victoryLand");
    for (let n = 0; n < 19; n++) step(g, 0, 0);
    assert.equal(f.state, "victoryLand");
    step(g, 0, 0);
    assert.equal(f.state, hp === 100 ? "perfect" : "victory");
  }
});

test("all fighters’ perfect wins have distinct animation and deterministic playback", () => {
  const signatures = new Set<string>();
  const ids = [...roster.map(f => f.id), karasuId, tokiId, fairyId, hibikiId];
  for (const id of ids) {
    const g = finish(id);
    step(g, 0, 0);
    const replay = structuredClone(g);
    const f = g.p[0], start = f.x;
    const samples = [];
    for (let k = 0; k < 90; k++) {
      step(g, K.left, K.right);
      step(replay, 0, 0);
      assert.equal(f.state, "perfect");
      if (k % 8 === 0) samples.push(f.blade.tip);
    }
    signatures.add(JSON.stringify(samples));
    assert.deepEqual(g, replay);
    if (id === 7) assert.ok(f.x > start + 200 && f.x <= 450);
  }
  assert.equal(signatures.size, ids.length);
});

test("a full-health timer lead against a surviving opponent is not a perfect KO", () => {
  const g = finish(7);
  g.timer = 1;
  g.p[1].hp = 1;
  step(g, 0, 0);
  assert.equal(g.p[0].state, "victory");
});
