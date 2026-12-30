import test from "node:test";
import assert from "node:assert/strict";
import { K } from "../shared/api";
import { create, rules, step } from "../shared/sim";
import {
  prepareTutorial,
  tutorialLessons,
  tutorialCue,
  tutorialStatus,
  tutorialOpponentInput,
  updateTutorial,
} from "../client/tutorial";

function drill(id: string) {
  const lesson = tutorialLessons.find((item) => item.id === id);
  assert.ok(lesson);
  const game = create(lesson.fighter ?? 0, 1, true, lesson.stage);
  const run = prepareTutorial(game, lesson);
  return { game, run };
}

test("tutorial course orders fundamentals, exposes optional custom drills and tracks completions", () => {
  const movement = tutorialLessons.filter((lesson) => lesson.section === "movement");
  const combos = tutorialLessons.filter((lesson) => lesson.section === "combos");
  assert.equal(movement[0].id, "move-turn");
  assert.equal(movement[1].id, "short-hop");
  assert.ok(movement.some((lesson) => lesson.optional && lesson.rule === "slideNair"));
  assert.ok(movement.some((lesson) => lesson.rule === "shffl"));
  assert.ok(combos.some((lesson) => lesson.rule === "threeHit"));
  assert.ok(combos.some((lesson) => !lesson.optional && lesson.rule === "juggle"));
  assert.ok(combos.some((lesson) => lesson.optional && lesson.rule === "airString"));
  assert.ok(combos.some((lesson) => lesson.rule === "upConfirm"));
  assert.ok(combos.some((lesson) => lesson.rule === "downChase"));
  assert.ok(combos.length >= 15, "combo course includes the expanded 15-route curriculum");
  assert.ok(combos.some((lesson) => lesson.dummyDI === "outward"));
  assert.ok(combos.some((lesson) => lesson.dummyDI === "inward"));
  assert.ok(combos.some((lesson) => lesson.fighter === 0));
  assert.ok(combos.some((lesson) => lesson.fighter === 2));
  assert.ok(tutorialLessons.some((lesson) => lesson.section === "spacing" && lesson.rule === "spacingTip"));
  assert.ok(tutorialLessons.some((lesson) => lesson.section === "spacing" && lesson.rule === "spacingHilt"));
  assert.ok(tutorialLessons.some((lesson) => lesson.section === "pressure" && lesson.rule === "lowShield"));
  assert.ok(tutorialLessons.some((lesson) => lesson.section === "pressure"));
  assert.ok(tutorialLessons.some((lesson) => lesson.section === "defense"));
  assert.ok(tutorialLessons.some((lesson) => lesson.id === "mixed-shield-punish" && lesson.dummyInput === "mixup"));
});
test("Kaze mastery lesson verifies ordinary dash and Gale hit without promising a combo", () => {
  const { game, run } = drill("kaze-gale-force");
  assert.equal(game.p[0].id, 7);
  assert.equal(game.p[1].x - game.p[0].x, 24);
  step(game, K.dash, 0);
  updateTutorial(game, K.dash, run);
  step(game, 0, 0);
  updateTutorial(game, 0, run);
  step(game, K.dash | K.shield, 0);
  updateTutorial(game, K.dash | K.shield, run);
  for (let i = 0; i < 10 && !run.sawGaleHit; i++) {
    step(game, 0, 0);
    updateTutorial(game, 0, run);
  }
  assert.equal(run.sawGaleHit, true);
  assert.equal(run.completed, true);
  assert.match(tutorialStatus(run), /Complete/);
  assert.equal(game.p[1].combo, 1);
});

test("Rei and Ren blade-route drills require true two-hit chains at the requested contact region",()=>{
  for (const id of ["tipper-chain", "hilt-chain"]) {
    const lesson = tutorialLessons.find(item => item.id === id)!;
    const game = create(lesson.fighter!, 1, true, lesson.stage);
    const run = prepareTutorial(game, lesson);
    for (let t = 0; t < 30 && !run.completed; t++) {
      const input = t === 0 || t === 9 ? K.attack : 0;
      step(game, input, 0);
      updateTutorial(game, input, run);
      if (game.p[1].combo < 2) assert.equal(run.completed, false);
    }
    assert.equal(game.p[1].combo, 2, id);
    assert.equal(run.requiredBladeHits, 2, id);
    assert.equal(run.completed, true, id);
  }
});

test("out-of-shield lesson gives the CPU four distinct legal attack looks", () => {
  const lesson = tutorialLessons.find((item) => item.id === "mixed-shield-punish")!;
  assert.equal(lesson.shieldStart, true);
  const inputs = [12, 54, 96, 138].map((tick) => tutorialOpponentInput(tick, true));
  assert.deepEqual(inputs, [K.attack, K.left | K.attack, K.down | K.attack, K.up | K.attack]);
  assert.equal(new Set(inputs).size, 4);
  assert.equal(tutorialOpponentInput(13, true), K.left, "the CPU closes distance between swings");
  assert.equal(tutorialOpponentInput(12, false), 0);
});

test("mixed shield drill actually lands the four CPU attacks on held guard", () => {
  const { game, run } = drill("mixed-shield-punish"), blocked = new Set<string>();
  for (let tick = 0; tick < 168; tick++) {
    step(game, K.shield, tutorialOpponentInput(tick, true));
    if (game.events.some((event) => event.i === 0 && event.type === "block"))
      blocked.add(game.p[1].move);
    updateTutorial(game, K.shield, run);
  }
  assert.deepEqual([...blocked].sort(), ["forward", "jab", "low", "up"]);
});

test("Tengu cues stay actionable and stop at completion", () => {
  const { run } = drill("spacing-tip");
  assert.equal(tutorialCue(run), "Forward + Attack. Touch with the tip.");
  run.completed = true;
  assert.equal(tutorialCue(run), "Complete.");
});

test("SHFFL lesson grades a short hop, aerial, post-aerial fastfall and landing", () => {
  const { game, run } = drill("shffl");
  const tick = (input = 0) => { step(game, input, 0); updateTutorial(game, input, run); };
  tick(K.jump);
  tick();
  for (let i = 0; i < rules.squat - 1; i++) tick(K.jump);
  assert.equal(run.shortHopLanded, false);
  tick(K.attack);
  assert.equal(run.sawAerial, true);
  for (let i = 0; i < 40 && game.p[0].vy < 0; i++) tick();
  tick(K.down);
  assert.equal(run.sawFastfallAfterAerial, true);
  for (let i = 0; i < 40 && !run.completed; i++) tick();
  assert.equal(run.landedAfterFastfall, true);
  assert.equal(run.completed, true);
});

test("spacing lessons grade real blade-tip and hilt contact", () => {
  for (const [id, zone] of [["spacing-tip", 0.9], ["spacing-hilt", 0.137]] as const) {
    const { game, run } = drill(id);
    const before = game.p[0].stats.sword;
    for (let i = 0; i < 24 && game.p[0].stats.sword === before; i++) {
      const input = i === 0 ? K.attack | K.right : 0;
      step(game, input, 0);
      updateTutorial(game, input, run);
    }
    assert.equal(run.completed, true, id);
    assert.ok(Math.abs(run.lastZone - zone) < 0.04, id);
  }
});

test("down tilt lesson requires a real hit on shield", () => {
  const { game, run } = drill("down-tilt-shield");
  for (let i = 0; i < 16 && !run.completed; i++) {
    const input = i === 0 ? K.attack | K.down : 0;
    step(game, input, K.shield);
    updateTutorial(game, input, run);
  }
  assert.equal(run.completed, true);
  assert.equal(run.blockedLow, true);
});

test("new combo route graders require both hits in the intended order", () => {
  const up = drill("up-tilt-upair");
  up.game.p[0].move = "up";
  up.game.p[1].combo = 1;
  up.game.events = [{ i: 0, type: "hit", x: 220, y: 180 }];
  updateTutorial(up.game, 0, up.run);
  assert.equal(up.run.completed, false);
  up.game.p[0].move = "uair";
  up.game.p[1].combo = 2;
  up.game.events = [{ i: 0, type: "hit", x: 220, y: 160 }];
  updateTutorial(up.game, 0, up.run);
  assert.equal(up.run.completed, true);

  const down = drill("dair-up-tilt");
  assert.equal(down.game.p[0].vy, 1.5);
  down.game.p[0].move = "dair";
  down.game.p[1].combo = 1;
  down.game.events = [{ i: 0, type: "hit", x: 210, y: 200 }];
  updateTutorial(down.game, 0, down.run);
  assert.equal(down.run.completed, false);
  down.game.p[0].move = "up";
  down.game.p[1].combo = 2;
  down.game.events = [{ i: 0, type: "hit", x: 210, y: 180 }];
  updateTutorial(down.game, 0, down.run);
  assert.equal(down.run.completed, true);
});

test("movement lesson completes after both directions and responsive travel", () => {
  const { game, run } = drill("move-turn");
  for (let i = 0; i < 32; i++) {
    step(game, K.left, 0);
    updateTutorial(game, K.left, run);
  }
  for (let i = 0; i < 32; i++) {
    step(game, K.right, 0);
    updateTutorial(game, K.right, run);
  }
  assert.equal(run.completed, true);
  assert.equal(tutorialStatus(run), "Complete.");
});

test("short-hop lesson recognizes a gentle jump and landing inside the expanded release window", () => {
  const { game, run } = drill("short-hop");
  step(game, K.jump, 0);
  updateTutorial(game, K.jump, run);
  step(game, 0, 0);
  updateTutorial(game, 0, run);
  for (let i = 0; i < rules.squat + 2; i++) {
    step(game, K.jump, 0);
    updateTutorial(game, K.jump, run);
  }
  for (let i = 0; i < 90 && !run.completed; i++) {
    step(game, 0, 0);
    updateTutorial(game, 0, run);
  }
  assert.equal(run.completed, true);
});

test("combo grading distinguishes a three-hit true combo from three unrelated hits", () => {
  const { game, run } = drill("three-hit");
  game.p[0].stats.sword = 3;
  updateTutorial(game, 0, run);
  assert.equal(run.completed, false);
  game.p[0].stats.combos = 1;
  updateTutorial(game, 0, run);
  assert.equal(run.completed, true);
});

test("up-air juggle starts with a readable setup and grades an actual aerial combo", () => {
  const { game, run } = drill("air-juggle");
  assert.equal(game.p[1].y, 169);
  assert.equal(game.p[1].platform, -1);
  assert.equal(game.p[1].state, "fall");
  game.p[0].move = "uair";
  game.p[1].combo = 2;
  game.events = [{ i: 0, type: "hit", x: 220, y: 170 }];
  updateTutorial(game, K.up | K.attack, run);
  assert.equal(run.uairHits, 1);
  assert.equal(run.bestDummyCombo, 2);
  assert.equal(run.completed, true);
});

test("optional aerial string requires neutral air, forward air and a continuing combo", () => {
  const { game, run } = drill("air-string");
  assert.equal(game.p[0].platform, -1);
  assert.equal(game.p[1].platform, -1);
  game.p[0].move = "nair";
  game.p[1].combo = 1;
  game.events = [{ i: 0, type: "hit", x: 210, y: 180 }];
  updateTutorial(game, K.attack, run);
  assert.equal(run.completed, false);
  game.p[0].move = "fair";
  game.p[1].combo = 2;
  game.events = [{ i: 0, type: "sweet", x: 215, y: 175 }];
  updateTutorial(game, K.attack | K.right, run);
  assert.equal(run.completed, true);
});

test("shield pressure and defense lessons grade their actual guard interactions", () => {
  const pressure = drill("shield-pressure");
  assert.equal(pressure.game.p[1].state, "shield");
  pressure.game.p[0].move = "fair";
  pressure.game.events = [{ i: 1, type: "block", x: 220, y: 205 }];
  updateTutorial(pressure.game, 0, pressure.run);
  assert.equal(pressure.run.completed, true);

  const broken = drill("shield-break");
  assert.equal(broken.game.p[1].shield, 34);
  broken.game.events = [{ i: 1, type: "break", x: 220, y: 205 }];
  updateTutorial(broken.game, 0, broken.run);
  assert.equal(broken.run.completed, true);

  const guard = drill("block-punish");
  assert.equal(guard.game.p[0].state, "shield");
  guard.game.events = [{ i: 0, type: "block", x: 220, y: 205 }];
  updateTutorial(guard.game, 0, guard.run);
  assert.equal(guard.run.completed, false);
  guard.game.p[0].move = "jab";
  guard.game.p[1].state = "hit";
  guard.game.events = [{ i: 0, type: "hit", x: 220, y: 205 }];
  updateTutorial(guard.game, 0, guard.run);
  assert.equal(guard.run.completed, true);
});

test("shield exit drills require dash and jump events from the guarded start", () => {
  const dash = drill("dash-shield-exit");
  assert.equal(dash.game.p[0].state, "shield");
  dash.game.events = [{ i: 0, type: "shieldDash", x: 195, y: 231 }];
  updateTutorial(dash.game, K.right, dash.run);
  assert.equal(dash.run.completed, true);

  const jump = drill("jump-shield-exit");
  jump.game.events = [{ i: 0, type: "shieldJump", x: 195, y: 231 }];
  updateTutorial(jump.game, K.jump, jump.run);
  assert.equal(jump.run.completed, true);
});

test("optional platform tech grades the ordered ledge, air dash, neutral-air route", () => {
  const { game, run } = drill("platform-airdash-nair");
  const player = game.p[0];
  run.previousPlatform = 1;
  player.platform = -1;
  game.events = [{ i: 0, type: "dash", x: player.x, y: player.y }];
  updateTutorial(game, 0, run);
  assert.equal(run.leftPlatform, true);
  assert.equal(run.sawAirDash, true);
  player.state = "attack";
  player.move = "nair";
  game.events = [];
  updateTutorial(game, 0, run);
  assert.equal(run.completed, true);
});

test("platform drop aerial requires an attack during the descent", () => {
  const {game,run} = drill("drop-aerial");
  for (let n = 0; n < 12 && !run.completed; n++) {
    const input = n === 0 ? K.down : n === 4 ? K.attack : 0;
    step(game,input,0);
    updateTutorial(game,input,run);
    if(n < 4) assert.equal(run.completed,false);
  }
  assert.equal(run.completed,true);
});
