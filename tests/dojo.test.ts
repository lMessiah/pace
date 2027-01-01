import test from "node:test";
import assert from "node:assert/strict";
import { K, standardRules } from "../shared/api";
import { create, step, tokiId, fairyId } from "../shared/sim";
import { fairyStage, clockStage, stages, platforms, zenCourtyardStage, zenGardenStage } from "../shared/stage";
import { dojoChallenges, dojoTrialsCleared, newDojoRun, observeDojo } from "../client/dojo";
import { createDojoOpponent } from "../client/dojo-opponent";

test("Dojo defines 26 categorized objectives with fixed gold, four CPU medal levels, and a final trial with optional preparation", () => {
  assert.equal(dojoChallenges.length, 26);
  assert.equal(dojoChallenges.some((c) => c.id === "unbroken"), false);
  assert.equal(dojoChallenges.some((c) => c.id === "breadth"), false);
  assert.deepEqual([...new Set(dojoChallenges.map((c) => c.category))], ["Precision", "Movement", "Offense", "Defense", "Trials"]);
  assert.equal(dojoChallenges.filter((c) => c.kind === "fixed").length, 14);
  assert.equal(dojoChallenges.filter((c) => c.kind === "duel").length, 12);
  assert.ok(dojoChallenges.every((c) => c.target > 0 && c.objective && c.tip));
  const medals=Object.fromEntries(dojoChallenges.filter(c=>c.id!=="grandmaster").map(c=>[c.id,{medal:1}]));
  assert.equal(dojoTrialsCleared(medals),true);
  delete medals.needle;
  assert.equal(dojoTrialsCleared(medals),false);
  assert.equal(dojoChallenges.at(-2)?.id,"hibiki");
  assert.equal(dojoChallenges.at(-1)?.id,"grandmaster");
});

test("fixed Dojo sparring uses varied legal CPU actions while The Anvil stays on guard", () => {
  const challenge = dojoChallenges.find((x) => x.id === "wall")!;
  const game = create(1, 0, true, 1);
  game.phase = "fight";
  game.wait = 0;
  const input = createDojoOpponent(challenge, 1, 7301);
  const seen = new Set<number>();
  let hasDash = false;
  for (let frame = 0; frame < 360; frame++) {
    const mask = input(game);
    seen.add(mask);
    hasDash ||= Boolean(mask & K.dashKeyOnly);
    step(game, 0, mask);
  }
  assert.ok(seen.size > 4, `expected varied CPU inputs, saw ${[...seen].join(",")}`);
  assert.ok([...seen].some((mask) => mask & K.jump), "CPU should vary vertical approach timing");
  assert.equal(hasDash, false, "the CPU uses legal double-tap inputs, not the player-only dash modifier");
  const anvil = dojoChallenges.find((x) => x.id === "anvil")!;
  assert.equal(createDojoOpponent(anvil, 1, 2)(game), K.shield);
});

test("Zen Garden is a flat exclusive practice stage and remains outside competitive stage selection", () => {
  assert.equal(zenGardenStage, 16);
  assert.equal(stages.length, 15);
  assert.deepEqual(platforms(zenGardenStage, 0), [{ x: 0, y: 231, w: 480 }]);
  assert.deepEqual(platforms(zenGardenStage, 1234), platforms(zenGardenStage, 0));
});

test("Grandmaster arena keeps Zen Garden separate from Courtyard's platform geometry", () => {
  assert.equal(zenCourtyardStage, 17);
  assert.equal(stages.length, 15, "neither Zen variant enters competitive selection");
  assert.deepEqual(platforms(zenCourtyardStage, 0), [
    { x: 0, y: 231, w: 480 }, { x: 90, y: 179, w: 93 }, { x: 297, y: 179, w: 93 },
  ]);
  assert.deepEqual(platforms(zenCourtyardStage, 900), platforms(zenCourtyardStage, 0));
});

test("The Needle counts actual Rei tip contact from the shared sword collision", () => {
  const c = dojoChallenges.find((x) => x.id === "needle")!;
  const g = create(0, 1, true, 1);
  g.p[0].x = 200; g.p[1].x = 243;
  let run = newDojoRun(g);
  for (let i = 0; i < 80 && !g.p[0].stats.sword; i++) {
    step(g, K.right | K.attack, 0);
    run = observeDojo(g, c, run, K.right | K.attack);
  }
  assert.equal(g.p[0].stats.sword, 1);
  assert.ok(g.p[0].zone >= .75, `actual contact was at ${g.p[0].zone}`);
  assert.equal(run.count, 1);
});

test("Duelist and Mountain advance only on a real game win and retain the full nine/three-opponent target", () => {
  for (const id of ["duelist", "mountain"]) {
    const challenge = dojoChallenges.find((x) => x.id === id)!;
    const g = create(0, 1, false, 1);
    const run = newDojoRun(g);
    g.phase = "over";
    g.winner = 0;
    const next = observeDojo(g, challenge, run, 0);
    assert.equal(next.count, 1);
    assert.equal(next.done, false);
    assert.equal(challenge.target, id === "duelist" ? 9 : 3);
  }
});

test("Redirection requires a directional DI input and grades a full avoided follow-up window", () => {
  const challenge = dojoChallenges.find((x) => x.id === "redirection")!;
  const g = create(0, 1, true, 1);
  const run = newDojoRun(g);
  g.p[0].stats.received = 1;
  observeDojo(g, challenge, run, K.right);
  assert.equal(run.count, 0);
  for (let i = 0; i < 17; i++) observeDojo(g, challenge, run, 0);
  assert.equal(run.count, 0);
  observeDojo(g, challenge, run, 0);
  assert.equal(run.count, 1);
});

test("precision and string opponents dash without attacking or guarding", () => {
  for (const challenge of dojoChallenges.filter(c => c.category === "Precision" || c.id === "string")) {
    const g = create(0, 1, true, zenGardenStage);
    const input = createDojoOpponent(challenge, 3, 42);
    const directions = new Set<number>();
    for (let frame = 0; frame < 360; frame++) {
      const mask = input(g);
      assert.equal(mask & (K.attack | K.shield), 0);
      if (mask & K.dash) directions.add(mask & (K.left | K.right));
      step(g, 0, mask);
    }
    assert.equal(directions.size, 2);
  }
});

test("The Clock uses Stillwater geometry and Toki has two air jumps and reduced damage", () => {
  assert.deepEqual(platforms(clockStage, 80), platforms(stages.indexOf("Stillwater Eyrie"), 80));
  const game = create(1, tokiId, true, clockStage);
  const [player, toki] = game.p;
  assert.equal(toki.jumps, 2);
  toki.x = player.x + 20;
  for (let frame = 0; frame < 12 && !game.stop; frame++) step(game, 0, K.attack);
  assert.equal(player.stats.received, 4.5);
});


test("Fairy arena puts Courtyard platforms against opposite walls", () => {
  assert.deepEqual(platforms(fairyStage,0), [
    {x:0,y:231,w:480}, {x:0,y:179,w:93}, {x:387,y:179,w:93},
  ]);
});

test("Fairy floats once per airtime and can reverse direction during the float", () => {
  const g = create(fairyId, 0, true, zenGardenStage);
  const f = g.p[0];
  Object.assign(f, {platform:-1, state:"fall", y:120});
  step(g,K.down,0);
  const jumps = f.jumps;
  step(g,K.up | K.jump,0);
  assert.equal(f.jumps,jumps);
  assert.equal(f.floatFrames,89);
  const y = f.y;
  for (let t=0;t<10;t++) step(g,K.left,0);
  assert.ok(f.vx < 0);
  for (let t=0;t<79;t++) step(g,K.right,0);
  assert.ok(f.vx > 0);
  assert.equal(f.y,y);
  assert.equal(f.floatFrames,0);
  step(g,K.down,0);
  step(g,K.up,0);
  assert.equal(f.floatFrames,0);
  assert.ok(f.y > y);
});

for (const stretch of [.1, .5, 2.5]) test(`sword stretch scales both blades by ${stretch}`, () => {
  const cheats = {permanent:false,gravity:0,jumps:false,vampire:false,glass:false,turbo:false,combo:0,stretch};
  const g = create(1,2,true,0,3,[0,0],undefined,{...standardRules,cheats});
  step(g,0,0);
  for (const {blade:{hand,tip}} of g.p)
    assert.ok(Math.abs(Math.hypot(hand.x-tip.x,hand.y-tip.y)-29*stretch)<.01);
});
