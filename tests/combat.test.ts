import test from "node:test";
import assert from "node:assert/strict";
import { K, type Game, type Blade } from "../shared/api";
import {
  create,
  step,
  bladeLength,
  contact,
  hurt,
  sweep,
  moves,
  pose,
  rules,
  roster,
  fighterConfig,
  bladeMultiplier,
  fighterStats,
  hasGaleForce,
  schoolPassives,
  kazeGaleForce,
} from "../shared/sim";
import { inputMask } from "../shared/input";
import { stages, platforms, bounds, boatStage, stageWidth } from "../shared/stage";

const { attack: A, jump: J, shield: S, left: L, right: R, down: D, up: U } = K;
function duel(distance = 22, id = 1, stage = 1) {
  const g = create(id, 1, true, stage);
  const [a, b] = g.p;
  a.x = 200;
  b.x = 200 + distance;
  return g;
}
function run(g: Game, n: number, a = 0, b = 0) {
  for (let i = 0; i < n; i++) step(g, a, b);
}
function until(g: Game, predicate: () => boolean, a = 0, b = 0, limit = 120) {
  while (limit-- && !predicate()) step(g, a, b);
  assert.ok(predicate(), "condition not reached by tick " + g.tick);
}
const near = (x: number, y: number, delta = 0.002) =>
  assert.ok(Math.abs(x - y) < delta, x + " vs " + y);

test("walk accelerates, reverses and will not cross", () => {
  const g = duel(),
    [a, b] = g.p;
  step(g, R, 0);
  near(a.vx, 0.65);
  run(g, 2, R);
  near(a.vx, 1.8);
  run(g, 14, L);
  near(a.vx, -1.8);
  assert.equal(a.face, -1);
  run(g, 60, R);
  assert.ok(a.x < b.x);
  assert.equal(b.face, -1);
});
test("nine fighters have one configured strength and weakness and exact derived modifiers", () => {
  assert.equal(roster.length, 9);
  assert.equal(fighterConfig.length, 9);
  assert.deepEqual(roster.map((r) => r.name), ["Rei", "Aki", "Ren", "Kaede", "Nami", "Tsubame", "Daigo", "Kaze", "Iwa"]);
  near(bladeMultiplier(0, 0), 1);
  near(bladeMultiplier(0, .5), 1);
  near(bladeMultiplier(0, 1), 1.2);
  near(bladeMultiplier(2, 0), 1.2);
  near(bladeMultiplier(2, .5), 1);
  near(bladeMultiplier(2, 1), 1);
  assert.equal(roster[3].shieldstunInflicted, 1.2);
  assert.equal(roster[3].groundDash, .85);
  assert.equal(roster[5].jumps, 2);
  assert.equal(roster[5].airShield, true);
  assert.equal(roster[5].groundDash, 1.06);
  assert.equal(roster[5].ground, 1.06);
  assert.equal(roster[5].airDash, 1.06);
  assert.equal(roster[5].groundAcceleration, 1.06);
  assert.equal(roster[5].turnaround, 1.06);
  assert.equal(roster[4].airDrift, 1.272);
  assert.equal(roster[4].shieldstunReceived, 1.2);
  assert.equal(roster[6].di, .5);
  assert.equal(roster[6].outgoingKnockback, 1);
  assert.equal(roster[7].groundDash, 1.06);
  assert.equal(roster[7].shieldMax, 80);
  assert.equal(roster[8].shieldstunReceived, .6);
  assert.equal(roster[8].jumpHeight, .85);
  assert.equal(roster[1].shieldMax, 100);
  const g = create(3, 0, true);
  step(g, K.dash, 0);
  near(g.p[0].vx, rules.dash * roster[3].groundDash);
});
test("school passives derive movement, First Blood, and shield pushback separately from fighter traits", () => {
  assert.equal(roster[0].firstBlood, true);
  assert.equal(roster[2].firstBlood, true);
  assert.equal(roster[3].firstBlood, true);
  assert.equal(roster[4].firstBlood, false);
  assert.equal(roster[6].mountain, true);
  assert.equal(roster[7].firstBlood, false);
  assert.equal(schoolPassives.blade.multiplier, 1.1);
  assert.equal(schoolPassives.wind.groundSpeed, 1.06);
  assert.equal(schoolPassives.mountain.shieldPushback, .1);
  assert.equal(kazeGaleForce.activeFirst, 3);
  assert.equal(kazeGaleForce.activeLast, 12);
  assert.equal(kazeGaleForce.armorLast, 12);
  assert.equal(kazeGaleForce.knockback, 5.4);
  assert.equal(kazeGaleForce.hitstun, 27);
  assert.equal(kazeGaleForce.shieldDamage, moves.jab.damage * 1.8);
  assert.equal(roster[4].airDrift, 1.272, "Nami's +20% drift stacks multiplicatively with Tailwind");
});
test("Karasu composes the current nine-fighter configuration once without entering the standard roster",()=>{
  const k=fighterStats(9);
  assert.equal(roster.length,9);
  assert.equal(k.name,"Karasu");
  assert.equal(k.firstBlood,true);
  assert.equal(k.mountain,true);
  near(k.ground,1.06);near(k.groundDash,1.06);near(k.airDash,1.06);near(k.groundAcceleration,1.06);near(k.turnaround,1.06);
  near(k.airDrift,1.272);near(k.di,.5);near(k.shieldstunInflicted,1.2);near(k.shieldstunReceived,.6);
  assert.equal(k.jumps,2);assert.equal(k.airShield,true);assert.equal(k.shieldMax,130);
  near(bladeMultiplier(9,0),1.2);near(bladeMultiplier(9,.5),1.2);near(bladeMultiplier(9,1),1.2);
  assert.equal(hasGaleForce(9),true);
  const g=create(9,0,true,1), [master,target]=g.p;
  master.x=200;target.x=225;g.phase="fight";
  step(g,K.dash|S,0);
  assert.equal(master.galeCharges,5);
  assert.equal(master.move,"gale");
});
test("First Blood boosts only the first unshielded hit of a true combo", () => {
  const g = duel(24, 0), [rei, dummy] = g.p;
  step(g, A, 0);
  until(g, () => dummy.combo === 1);
  assert.equal(100 - dummy.hp, 6);
  assert.ok(g.events.some((e) => e.type === "firstBlood"));
  step(g, 0, 0);
  step(g, A, 0);
  until(g, () => dummy.combo === 2);
  assert.equal(100 - dummy.hp, 11, "second hit returns to the ordinary five damage");
  assert.equal(g.events.some((e) => e.type === "firstBlood"), false);
  assert.equal(rei.stats.sword, 2);
});
test("First Blood damage does not change hitstun or knockback", () => {
  const rei = duel(23.2, 0), aki = duel(23.2, 1);
  rei.p[0].x = aki.p[0].x = 200;
  rei.p[1].x = aki.p[1].x = 223.2;
  step(rei, A, 0); step(aki, A, 0);
  until(rei, () => rei.p[1].combo === 1);
  until(aki, () => aki.p[1].combo === 1);
  assert.equal(100 - rei.p[1].hp, 6);
  assert.equal(100 - aki.p[1].hp, 5);
  assert.equal(rei.p[1].left, aki.p[1].left);
  run(rei, rei.stop); run(aki, aki.stop);
  assert.equal(rei.p[1].power, aki.p[1].power);
});
test("shielded Blade attacks do not receive or consume First Blood", () => {
  const g = duel(24, 0), [rei, dummy] = g.p;
  dummy.state = "shield";
  dummy.prev = S;
  step(g, A, S);
  until(g, () => g.events.some((e) => e.type === "block"), A, S);
  assert.equal(dummy.hp, 100);
  assert.equal(g.events.some((e) => e.type === "firstBlood"), false);
  // A later stray hit is still eligible after the defender becomes actionable.
  dummy.state = "idle"; dummy.left = 0; dummy.guard = 0; dummy.prev = 0;
  dummy.x = 224; dummy.vx = 0;
  rei.x = 200; rei.vx = 0;
  rei.state = "idle"; rei.left = 0; rei.prev = 0; rei.spent = false;
  step(g, A, 0);
  until(g, () => dummy.combo === 1);
  assert.equal(100 - dummy.hp, 6);
});
test("Kaze activates Gale Force during dash, hits, and accepts a buffered jump after hitstop", () => {
  const g = duel(24, 7), [kaze, dummy] = g.p;
  kaze.x = 200; dummy.x = 224;
  step(g, K.dash | S, 0);
  assert.equal(kaze.move, "gale");
  assert.ok(g.events.some((e) => e.type === "galeStart"));
  assert.equal(kaze.galeCharges, 5, "Kaze's Gale does not consume a limited resource");
  until(g, () => kaze.galeHit, K.dash);
  assert.equal(100 - dummy.hp, 3);
  assert.equal(dummy.ny, -1);
  assert.equal(dummy.left, kazeGaleForce.hitstun);
  assert.equal(kaze.galeCancel, true);
  assert.equal(kaze.vx, 0, "a grounded Gale hit stops Kaze's dash immediately");
  assert.equal(kaze.platform, 0, "grounded Kaze remains on the stage");
  const stop = g.stop;
  for (let i = 0; i < stop; i++) step(g, K.jump, 0);
  step(g, K.jump, 0);
  assert.equal(kaze.state, "squat", "jump is accepted after Gale hitstop");
  assert.equal(dummy.combo, 1);
});
test("airborne Gale hit creates a solid temporary platform that vanishes on departure", () => {
  const g = duel(120, 7), [kaze, target] = g.p;
  Object.assign(kaze, { x: 200, y: 205, platform: -1, vy: 0, vx: 0, state: "dash", move: "gale", t: 4, left: 8, galeHit: false, galeArmorSpent: false });
  Object.assign(target, { x: 224, y: 205, platform: -1, vy: 0, vx: 0, state: "fall", left: 0 });
  step(g, 0, 0);
  assert.equal(kaze.galeHit, true, "the expanded shoulder reaches the airborne target");
  assert.equal(kaze.vx, 0, "Kaze stops on air contact");
  assert.equal(kaze.state, "dash", "the air bash animation finishes before the plant pose");
  assert.equal(kaze.galePlantPending, true);
  assert.equal(kaze.platform, -1, "the temporary platform waits for the end of the animation");
  assert.equal(g.galePlatforms.length, 0);
  const heldY = kaze.y;
  until(g, () => String(kaze.state) === "galePlant", 0, 0);
  assert.equal(kaze.platform, 1, "the temporary platform is a real simulation platform");
  assert.equal(g.galePlatforms.length, 1);
  assert.equal(kaze.y, g.galePlatforms[0].y);
  assert.equal(kaze.y, heldY, "Kaze pauses in place during the airborne Gale animation");
  assert.ok(g.platforms[kaze.platform].owner === 0);
  const restored = structuredClone(g);
  while (g.stop) { step(g, 0, 0); step(restored, 0, 0); }
  for (let frame = 0; frame < kazeGaleForce.plantLag; frame++) { step(g, 0, 0); step(restored, 0, 0); }
  assert.deepEqual(restored, g, "a restored rollback snapshot keeps the platform and state identical");
  step(g, K.jump, 0);
  run(g, 7, K.jump, 0);
  assert.equal(kaze.platform, -1, "jumping leaves the temporary platform");
  assert.equal(g.galePlatforms.length, 0, "the platform is removed on the departure step");
  assert.equal(g.platforms.some((platform) => platform.owner === 0), false);
});
test("Kaze can drop through his Gale platform immediately without freezing or crashing", () => {
  const g = duel(120, 7), [kaze, target] = g.p;
  Object.assign(kaze, { x: 200, y: 180, platform: -1, vy: 0, vx: 0, state: "fall", left: 0, airDashAvailable: true });
  Object.assign(target, { x: 224, y: 180, platform: -1, vy: 0, vx: 0, state: "fall", left: 0 });
  step(g, K.dash | S, 0);
  until(g, () => kaze.galeHit, 0, 0);
  assert.equal(g.galePlatforms.length, 0, "the hit platform is deferred until the bash animation ends");
  while (g.stop) step(g, 0, 0);
  until(g, () => kaze.state === "galePlant", 0, 0);
  assert.equal(kaze.state, "galePlant");
  assert.equal(g.galePlatforms.length, 1);
  const y = kaze.y;
  step(g, D, 0);
  assert.equal(kaze.state, "drop");
  assert.equal(kaze.platform, -1);
  assert.equal(kaze.y > y, true, "Kaze begins falling on the Down input frame");
  assert.equal(g.galePlatforms.length, 0, "the temporary platform is removed on departure");
  assert.ok(g.events.some((event) => event.i === 0 && event.type === "drop"));
  run(g, 6, 0, 0);
  assert.notEqual(kaze.state, "galePlant", "the player does not remain stuck in the plant state");
  assert.equal(kaze.drop, -1, "the removed temporary platform cannot leave a stale drop reference");
});
test("airborne Gale normalizes a reconnect snapshot missing temporary-platform state", () => {
  const g = duel(120, 7), [kaze, target] = g.p;
  delete (g as Partial<Game>).galePlatforms;
  Object.assign(kaze, { x: 200, y: 205, platform: -1, vy: 0, vx: 0, state: "dash", move: "gale", t: 4, left: 8, galeHit: false });
  Object.assign(target, { x: 224, y: 205, platform: -1, vy: 0, vx: 0, state: "fall", left: 0 });
  step(g, 0, 0);
  assert.equal(kaze.galeHit, true);
  assert.equal(g.galePlatforms.length, 0);
  while (kaze.state !== "galePlant") step(g, 0, 0);
  assert.equal(g.galePlatforms.length, 1);
  assert.equal(g.platforms[kaze.platform].owner, 0);
});
test("air Gale suspends Kaze through the bash and releases him to fall on a whiff", () => {
  const g = duel(120, 7), [kaze] = g.p;
  Object.assign(kaze, { x: 200, y: 160, platform: -1, vy: 3, vx: 0, state: "fall", left: 0 });
  g.p[1].x = 390;
  step(g, K.dash | S, 0);
  const heldY = kaze.y;
  assert.equal(kaze.vy, 0);
  while (!g.events.some((event) => event.i === 0 && event.type === "galeWhiff")) {
    step(g, 0, 0);
    assert.equal(kaze.y, heldY, "falling stays paused through the active Gale animation");
  }
  assert.equal(kaze.state, "galeRecovery");
  assert.equal(g.galePlatforms.length, 0, "a whiff creates no platform");
  run(g, 3, 0, 0);
  assert.ok(kaze.y > heldY, "gravity resumes after the Gale animation ends");
});
test("air Gale hit can cancel after hitstop and places the platform before the jump", () => {
  const g = duel(120, 7), [kaze, target] = g.p;
  Object.assign(kaze, { x: 200, y: 180, platform: -1, vy: 1.8, vx: 0, state: "fall", left: 0 });
  Object.assign(target, { x: 224, y: 180, platform: -1, vy: 0, vx: 0, state: "fall", left: 0 });
  step(g, K.dash | S, 0);
  until(g, () => kaze.galeHit, 0, 0);
  assert.equal(g.galePlatforms.length, 0);
  while (g.stop) step(g, J, 0);
  step(g, J, 0);
  assert.equal(kaze.state, "squat");
  assert.ok(kaze.platform >= 0, "the hit platform is placed before the buffered jump begins");
  assert.equal(g.galePlatforms.length, 1);
});
test("Gale stays active through the dash window and launches about one and a half fighter-heights", () => {
  const g = duel(24, 7), [kaze, target] = g.p;
  const startY = target.y;
  step(g, K.dash | S, 0);
  until(g, () => g.events.some((event) => event.i === 0 && event.type === "galeHit"), 0, 0);
  while (g.stop) step(g, 0, 0);
  let apex = target.y, frames = 0;
  while (target.vy < 0 && frames++ < 30) {
    step(g, 0, 0);
    apex = Math.min(apex, target.y);
  }
  assert.ok(Math.abs((startY - apex) - 51.3) <= 2, `launch apex ${startY - apex} units ≈ 1.6 × 32-unit fighter height`);

  const whiff = duel(180, 7), [attacker] = whiff.p;
  attacker.x = 200; whiff.p[1].x = 380;
  step(whiff, K.dash | S, 0);
  const started = whiff.tick;
  until(whiff, () => whiff.events.some((event) => event.i === 0 && event.type === "galeWhiff"), 0, 0);
  assert.equal(whiff.tick - started, 12, "two startup frames then ten active frames spans the dash plus two frames");
});
test("Kaze holds a still emerald plant for fourteen frames and can jump-cancel it", () => {
  const g = duel(24, 7), [kaze] = g.p;
  step(g, K.dash | S, 0);
  until(g, () => kaze.galeHit, 0, 0);
  const plantEventSeen = g.events.some((event) => event.i === 0 && event.type === "galePlant");
  while (g.stop) step(g, 0, 0);
  assert.equal(kaze.state, "galePlant");
  assert.ok(kaze.left <= kazeGaleForce.plantLag && kaze.left >= kazeGaleForce.plantLag - kazeGaleForce.hitstop - 1);
  assert.equal(kaze.vx, 0, "grounded plant kills dash drift");
  assert.ok(plantEventSeen);
  run(g, 6, 0, 0);
  assert.equal(kaze.state, "galePlant", "the grounded pose remains active beyond the old four-frame stop");
  step(g, K.jump, 0);
  assert.equal(kaze.state, "squat", "jump cancels the extended plant pose");
  until(g, () => kaze.state === "rise", K.jump, 0);
  step(g, K.up | A, 0);
  assert.equal(kaze.state, "attack");
  assert.equal(kaze.move, "uair");
});
test("Kaze uses Shield + dash for Gale; Attack + dash stays ordinary", () => {
  const ground = duel(120, 7);
  step(ground, R, 0); step(ground, 0, 0); step(ground, R, 0);
  assert.equal(ground.p[0].move, "");
  assert.equal(ground.events.some((e) => e.type === "galeStart"), false);
  step(ground, 0, 0);
  step(ground, K.dash | A, 0);
  assert.notEqual(ground.p[0].move, "gale");
  assert.equal(ground.p[0].galeCharges, 5);
  const activation = duel(120, 7);
  step(activation, K.dash | S, 0);
  assert.equal(activation.p[0].move, "gale");
  assert.equal(activation.p[0].galeCharges, 5);
  assert.ok(activation.events.some((e) => e.type === "galeStart"));
  const delayedShield = duel(120, 7);
  step(delayedShield, K.dash, 0);
  assert.equal(delayedShield.p[0].state, "dash");
  assert.notEqual(delayedShield.p[0].move, "gale");
  step(delayedShield, S, 0);
  assert.equal(delayedShield.p[0].move, "gale", "a fresh Shield press just after dash start activates Gale");
  assert.equal(delayedShield.p[0].galeCharges, 5);
  const lastFrameShield = duel(120, 7);
  step(lastFrameShield, K.dash, 0);
  run(lastFrameShield, kazeGaleForce.shieldInputWindow - 1, 0);
  assert.equal(lastFrameShield.p[0].t, kazeGaleForce.shieldInputWindow);
  step(lastFrameShield, S, 0);
  assert.equal(lastFrameShield.p[0].move, "gale", "Shield is accepted on the seventh dash frame");
  const heldShield = duel(120, 7);
  heldShield.p[0].x = 200; heldShield.p[1].x = 390;
  step(heldShield, K.dash | S, 0);
  until(heldShield, () => heldShield.events.some((e) => e.i === 0 && e.type === "galeWhiff"), S, 0);
  assert.equal(heldShield.p[0].state, "galeRecovery", "holding Shield through the bash cannot turn it into guard midway");
  const lateShield = duel(120, 7);
  step(lateShield, K.dash, 0); run(lateShield, kazeGaleForce.shieldInputWindow, 0);
  assert.equal(lateShield.p[0].t, kazeGaleForce.shieldInputWindow + 1);
  step(lateShield, S, 0);
  assert.notEqual(lateShield.p[0].move, "gale", "Shield outside the opening window remains a normal guard");
  assert.equal(lateShield.p[0].galeCharges, 5);
  const doubleTap = duel(120, 7);
  step(doubleTap, R | S, 0); step(doubleTap, S, 0); step(doubleTap, R | S, 0);
  assert.equal(doubleTap.p[0].move, "gale", "shield held through a double tap activates Gale");
  assert.equal(doubleTap.p[0].galeCharges, 5);
  const air = duel(120, 7), f = air.p[0];
  f.platform = -1; f.y = 180; f.vy = 0; f.state = "fall";
  step(air, K.dash | S, 0);
  assert.equal(f.state, "dash");
  assert.equal(f.move, "gale");
  assert.equal(air.events.some((e) => e.type === "galeStart"), true);
  near(f.vx, rules.dash * roster[7].airDash);
  const delayedAir = duel(120, 7), airborne = delayedAir.p[0];
  airborne.platform = -1; airborne.y = 180; airborne.vy = 0; airborne.state = "fall";
  step(delayedAir, K.dash, 0); step(delayedAir, S, 0);
  assert.equal(airborne.move, "gale", "aerial Shield can follow the initial air-dash input");
  assert.equal(airborne.galeCharges, 5);
});
test("air Gale refreshes only the dash, and disabled air-dash rules still reject activation", () => {
  const g = duel(24, 7), [kaze, dummy] = g.p;
  Object.assign(kaze, { platform: -1, y: 180, vy: 0, state: "fall", jumps: 0, airDashAvailable: true });
  Object.assign(dummy, { platform: -1, y: 180, x: 224 });
  step(g, K.dash | S, 0);
  assert.equal(kaze.airDashAvailable, false);
  until(g, () => g.events.some((event) => event.i === 0 && event.type === "galeHit"), 0, 0);
  assert.equal(kaze.airDashAvailable, true);
  assert.equal(kaze.jumps, 0, "Gale does not restore an aerial jump");
  assert.equal(dummy.combo, 1);

  const classic = duel(120, 7), grounded = classic.p[0];
  grounded.platform = -1; grounded.y = 180; grounded.state = "fall";
  classic.ruleset.airDashing = false;
  step(classic, K.dash | S, 0);
  assert.notEqual(grounded.move, "gale");
  assert.equal(grounded.galeCharges, 5);
});
test("Kaze can activate Gale indefinitely", () => {
  const g = duel(180, 7), kaze = g.p[0];
  g.p[1].x = 430;
  for (let activation = 0; activation < 12; activation++) {
    if (kaze.state === "galeRecovery" || kaze.move === "gale")
      until(g, () => kaze.state !== "galeRecovery" && kaze.move !== "gale", 0, 0);
    kaze.x = 200;
    step(g, K.dash | S, 0);
    assert.equal(kaze.galeCharges, 5);
    assert.equal(kaze.move, "gale");
    until(g, () => kaze.move !== "gale", 0, 0);
  }
  assert.equal(kaze.galeCharges, 5, "the compatibility field remains stable while Kaze's ability is unlimited");
  const nextRound = create(7, 0, false, 1);
  assert.equal(nextRound.p[0].galeCharges, 5);
  const training = create(7, 0, true, 1);
  training.infiniteGale = true;
  step(training, K.dash | S, 0);
  assert.equal(training.p[0].galeCharges, 5);
});
test("Kaze armor absorbs one attack's force, but keeps full and lethal damage", () => {
  function armored(hp = 100) {
    const g = create(7, 0, false, 1), [kaze, attacker] = g.p;
      Object.assign(kaze, { x: 200, hp, state: "dash", move: "gale", t: 10, left: 20, vx: 4.876, galeArmorSpent: false, galeHit: false });
    Object.assign(attacker, { x: 218, face: -1, state: "attack", move: "jab", t: 5, left: 10, spent: false });
    attacker.blade = attacker.previous = pose(attacker);
    g.phase = "fight";
    step(g, 0, 0);
    return g;
  }
  const g = armored(), [kaze] = g.p;
  assert.ok(g.events.some((e) => e.type === "armor"));
  assert.equal(kaze.hp, 94);
  assert.equal(kaze.state, "galePlant", "a same-frame Gale hit leaves Kaze in the planted state");
  assert.equal(kaze.galeArmorSpent, true);
  assert.equal(kaze.invuln, 0);
  const lethal = armored(3);
  assert.equal(lethal.p[0].hp, 0, "armor does not prevent KO");
  assert.equal(lethal.phase, "end");
});
test("Kaze's next hit interrupts after its one armor charge was spent", () => {
  const g = duel(18, 7), [kaze, attacker] = g.p;
  Object.assign(kaze, { x: 200, state: "dash", move: "gale", t: 1, left: 9, vx: 4.876, galeArmorSpent: false, galeHit: false });
  Object.assign(attacker, { x: 218, face: -1, state: "attack", move: "jab", t: 5, left: 10, spent: false });
  attacker.blade = attacker.previous = pose(attacker);
  step(g, 0, 0);
  run(g, g.stop, 0, 0);
  Object.assign(kaze, { x: 200, y: 231, platform: 0, state: "dash", move: "gale", t: 3, left: 5, vx: 0, galeHit: true, galeArmorSpent: true });
  Object.assign(attacker, { x: 218, y: 231, platform: 0, face: -1, state: "attack", move: "jab", t: 5, left: 10, spent: false });
  attacker.blade = attacker.previous = pose(attacker);
  step(g, 0, 0);
  assert.equal(kaze.state, "hit");
});
test("Kaze whiff locks actions for twelve frames while preserving forward momentum", () => {
  const g = duel(150, 7), kaze = g.p[0];
  kaze.x = 200; g.p[1].x = 350;
  step(g, K.dash | S, 0);
  until(g, () => g.events.some((e) => e.type === "galeWhiff"), 0, 0);
  assert.equal(kaze.state, "galeRecovery");
  assert.ok(kaze.vx > 0);
  assert.equal(kaze.left, 11);
  step(g, A | S | J | K.dash, 0);
  assert.equal(kaze.state, "galeRecovery");
  run(g, 11, 0, 0);
  assert.equal(kaze.state, "idle");
});
test("a Mountain shield reduces both sides' sword pushback by ninety percent", () => {
  const g = duel(20, 6), [daigo, iwa] = g.p;
  daigo.x = 200; iwa.x = 220; iwa.state = "shield"; iwa.prev = S;
  step(g, A, S);
  until(g, () => g.events.some((e) => e.type === "block"), A, S);
  near(iwa.vx, 0.275);
  near(daigo.vx, -0.135);
});
test("Kaze's shield bash is −5f on block, including against a Mountain shield", () => {
  const g = create(7, 6, true, 1), [kaze, daigo] = g.p;
  kaze.x = 200; daigo.x = 216; daigo.state = "shield"; daigo.prev = S;
  step(g, K.dash | S, S);
  until(g, () => g.events.some((e) => e.type === "galeBlock"), K.dash, S);
  assert.equal(kaze.state, "galeRecovery");
  assert.equal(daigo.guard, 7, "Gale keeps its pre-existing shieldstun value");
  assert.equal(kaze.left, 15, "7f shieldstun + 3f release + 5f disadvantage");
  near(daigo.vx, 0.275);
  near(kaze.vx, -0.135);
  run(g, g.stop, K.dash, 0);
  let defenderReady = -1, attackerReady = -1;
  for (let frame = 1; frame <= 36; frame++) {
    step(g, 0, 0);
    if (defenderReady < 0 && daigo.state !== "shield" && daigo.state !== "release") defenderReady = frame;
    if (attackerReady < 0 && kaze.state !== "galeRecovery") attackerReady = frame;
  }
  assert.ok(attackerReady - defenderReady >= 4 && attackerReady - defenderReady <= 6, `${attackerReady - defenderReady}f measured advantage`);
});
test("Kaze Fragile Guard multiplies Kaede and Aki shieldstun traits", () => {
  assert.equal(roster[7].shieldstunReceived, 1.3);
  for (const [attackerId, expected] of [[3, 9], [1, 7]] as const) {
    const g = create(attackerId, 7, true, 1), [attacker, kaze] = g.p;
    attacker.x = 200; kaze.x = 216; kaze.state = "shield"; kaze.prev = S;
    step(g, A, S);
    until(g, () => g.events.some((event) => event.type === "block"), A, S);
    assert.equal(kaze.guard, expected, attackerId === 3 ? "Kaede × Kaze = 1.56× shieldstun" : "Aki × Kaze = 1.105× shieldstun");
    assert.equal(kaze.hp, 100);
  }
});
test("shield hitstop and attacker hitstun open reaction punishes, including for Iwa", () => {
  const g = create(5, 8, true, 1), [attacker, iwa] = g.p;
  attacker.x = 200; iwa.x = 220; iwa.state = "shield"; iwa.prev = S;
  step(g, A, S);
  until(g, () => g.events.some((event) => event.type === "block"), A, S);
  assert.equal(g.stop, rules.shield.hitstop);
  assert.equal(iwa.guard, 4, "Iwa retains his reduced shieldstun and can act earlier");
  assert.equal(rules.shield.attackerHitstun, 4);
  const akiHit = create(1, 0, true, 1), [aki, rei] = akiHit.p;
  aki.x = 200; rei.x = 220; rei.state = "shield"; rei.prev = S;
  step(akiHit, A, S);
  until(akiHit, () => akiHit.events.some((event) => event.type === "block"), A, S);
  assert.equal(rei.guard, 5, "Aki's −15% inflicted shieldstun lets the defender act earlier");

  for (const [attackerId, defenderId, advantage] of [[5, 5, 7], [5, 8, 12], [1, 5, 9]] as const) {
    const punish = create(attackerId, defenderId, true, 1), [forward, guard] = punish.p;
    forward.x = 200; guard.x = 235; guard.state = "shield"; guard.prev = S;
    step(punish, R | A, S);
    until(punish, () => punish.events.some((event) => event.type === "block"), R | A, S);
    assert.equal(punish.stop, 5);
    run(punish, punish.stop);
    let attackerReady = -1, defenderReady = -1;
    for (let frame = 1; frame <= 36; frame++) {
      step(punish, 0, 0);
      if (attackerReady < 0 && forward.state !== "attack") attackerReady = frame;
      if (defenderReady < 0 && guard.state !== "shield" && guard.state !== "release") defenderReady = frame;
    }
    assert.equal(attackerReady - defenderReady, advantage, `${attackerId} attacking ${defenderId} shield should offer a ${advantage}f punish window`);
  }
});
test("initial dash crosses, runs on hold, dances and cancels into shield or attack", () => {
  const g = duel(),
    [a, b] = g.p;
  step(g, R, 0);
  step(g, 0, 0);
  run(g, 10, R);
  assert.equal(a.state, "dash");
  near(a.vx, 4.6);
  assert.ok(a.x > b.x);
  assert.equal(b.face, -1);
  run(g, 4, R);
  assert.equal(a.state, "run");
  near(a.vx, 3.2);
  step(g, A | R, 0);
  assert.equal(a.move, "rush");
  const h = duel();
  step(h, R, 0);
  step(h, 0, 0);
  step(h, R, 0);
  step(h, L, 0);
  assert.equal(h.p[0].state, "dash");
  near(h.p[0].vx, -4.6);
  step(h, S, 0);
  assert.equal(h.p[0].state, "shield");
});
test("air dashes stay responsive while ordinary and combo hitstun cannot be escaped", () => {
  const g = duel(12),
    [a, b] = g.p;
  run(g, rules.squat + 2, J);
  assert.equal(a.platform, -1);
  step(g, R, 0);
  step(g, 0, 0);
  step(g, R, 0);
  assert.equal(a.state, "dash");
  near(a.vx, 4.6);
  assert.equal(a.invuln, 0);
  run(g, 5, R);
  assert.ok(a.x > b.x);
  assert.equal(a.state, "dash");

  const h = duel();
  Object.assign(h.p[0], { state: "hit", platform: -1, combo: 2, left: 18 });
  step(h, R, 0);
  step(h, 0, 0);
  step(h, R, 0);
  assert.equal(h.p[0].state, "hit");
  assert.equal(h.p[0].invuln, 0);

  const combo = duel();
  Object.assign(combo.p[0], { state: "hit", platform: -1, combo: 3, left: 18 });
  step(combo, R, 0);
  step(combo, 0, 0);
  step(combo, R, 0);
  assert.equal(combo.p[0].state, "hit");
  assert.equal(combo.p[0].invuln, 0);

  const attack = duel(120);
  run(attack, rules.squat + 2, J);
  step(attack, A, 0);
  assert.equal(attack.p[0].state, "attack");
  step(attack, R, 0);
  step(attack, 0, 0);
  step(attack, R, 0);
  assert.equal(attack.p[0].state, "dash");
  assert.equal(attack.p[0].move, "");
});
test("dedicated dash key replaces ordinary double taps in key mode", () => {
  const g = duel(), mode = K.dashKeyOnly;
  step(g, R | mode, 0);
  step(g, mode, 0);
  step(g, R | mode, 0);
  assert.notEqual(g.p[0].state, "dash");
  step(g, R | mode | K.dash, 0);
  assert.equal(g.p[0].state, "dash");
  near(g.p[0].vx, rules.dash);
  const keys = [...Array(13).fill(""), "KeyC"];
  assert.equal(inputMask("KeyC", keys), K.dash);
});
test("air shield keeps falling while held", () => {
  const g = duel(), f = g.p[0];
  Object.assign(f, { state: "fall", y: 180, vy: 1.2, platform: -1 });
  const y = f.y, shield = f.shield;
  step(g, S, 0);
  assert.equal(f.state, "shield");
  assert.equal(f.platform, -1);
  assert.ok(f.y > y && f.vy > 1.2);
  run(g, 3, S);
  assert.ok(f.shield < shield);
  assert.equal(f.state, "shield");
  const landing = duel(), guard = landing.p[0];
  Object.assign(guard, { state: "fall", y: 230, vy: 2, platform: -1 });
  step(landing, S, 0);
  assert.equal(guard.platform, 0);
  assert.equal(guard.state, "shield");
});
test("shield exits directly into a jump or dash without a release state", () => {
  const jumping = duel(), a = jumping.p[0];
  Object.assign(a, { state: "shield", prev: S, guard: 0, platform: 0, x: 100 });
  step(jumping, J, 0);
  assert.equal(a.state, "squat");
  assert.ok(jumping.events.some((event) => event.type === "shieldJump"));
  until(jumping, () => a.state === "rise");
  assert.ok(a.vy < 0);

  const dashing = duel(80), d = dashing.p[0];
  Object.assign(d, { state: "shield", prev: S, guard: 0, platform: 0, x: 100 });
  step(dashing, S | L, 0);
  step(dashing, S, 0);
  step(dashing, S | L, 0);
  assert.equal(d.state, "dash");
  assert.ok(dashing.events.some((event) => event.i === 0 && event.type === "dash"));
  assert.ok(d.guardExit > 0);
  step(dashing, S | L, 0);
  assert.equal(d.state, "dash");

  const air = duel(80), aerial = air.p[0];
  Object.assign(aerial, { state: "shield", prev: S, guard: 0, platform: -1, y: 180, vy: 1.2 });
  step(air, S | R, 0);
  step(air, S, 0);
  step(air, S | R, 0);
  assert.equal(aerial.state, "dash");
  assert.equal(aerial.invuln, 0);
  assert.ok(aerial.vy > 1.2);
});
test("up attack cancels jump squat within five frames and aerial startups are faster", () => {
  const g = duel(), f = g.p[0];
  step(g, J, 0);
  assert.equal(f.state, "squat");
  step(g, A | U, 0);
  assert.equal(f.state, "attack");
  assert.equal(f.move, "up");
  assert.equal(f.platform, 0);
  assert.ok(moves.nair.startup <= 3);
  assert.ok(moves.fair.startup <= 4);
  assert.ok(moves.bair.startup <= 5);
  assert.ok(moves.uair.startup <= 4);
  assert.ok(moves.dair.startup <= 7);
  const late = duel(), a = late.p[0];
  step(late, J, 0);
  run(late, rules.jumpCancel, 0, 0);
  step(late, A | U, 0);
  assert.notEqual(a.move, "up");
});
test("up air cancels the spent double jump's rise instead of carrying its launch", () => {
  const g = duel(120), f = g.p[0];
  run(g, rules.squat + 2, J);
  step(g, 0, 0);
  step(g, J, 0);
  assert.equal(f.jumps, 0);
  assert.ok(f.vy < -5);
  step(g, 0, 0);
  step(g, A | U, 0);
  assert.equal(f.move, "uair");
  assert.ok(f.vy > -1, "up air stops the remaining double-jump ascent");
});
test("up air cancels double jump throughout the three-frame input window only", () => {
  const recent = duel(120), a = recent.p[0];
  run(recent, rules.squat + 2, J);
  step(recent, 0, 0);
  step(recent, J, 0);
  run(recent, 2, 0, 0);
  assert.ok(a.doubleJumpAge >= 2 && a.doubleJumpAge <= rules.doubleJumpCancel);
  step(recent, A | U, 0);
  assert.equal(a.move, "uair");
  assert.equal(a.doubleJumpAge, -1);
  assert.ok(a.vy > -1, "late air input inside the window ends the jump burst");

  const expired = duel(120), b = expired.p[0];
  run(expired, rules.squat + 2, J);
  step(expired, 0, 0);
  step(expired, J, 0);
  run(expired, rules.doubleJumpCancel + 1, 0, 0);
  assert.equal(b.doubleJumpAge, -1);
  step(expired, A | U, 0);
  assert.equal(b.move, "uair");
  assert.ok(b.vy < 0, "after the window, up air does not erase ordinary ascent");
});
test("hit-confirmed up tilt cancels to jump and buffers its up air", () => {
  const g = duel(), f = g.p[0];
  Object.assign(f, { state: "attack", move: "up", connected: true, platform: 0, left: 10, t: 12, prev: 0 });
  step(g, J | A | U, 0);
  assert.equal(f.state, "squat");
  assert.ok(g.events.some((event) => event.type === "upJumpCancel"));
  run(g, rules.squat, J | A | U);
  assert.equal(f.move, "uair");
});
test("up tilt into up air connects at close, middle and tip spacing for all three fighters", () => {
  for (const id of [0, 1, 2]) for (const distance of [12, 24, 36]) {
    const g = duel(distance, id), [a, b] = g.p;
    const start = a.stats.sword;
    step(g, A | U, 0);
    until(g, () => a.stats.sword > start, 0, 0, 40);
    const upTiltZone = a.zone;
    while (g.stop) step(g, 0, 0);
    // Keep the buffered chord held through the hit-confirm squat.
    until(g, () => a.move === "uair", J | A | U, 0, 8);
    const followup = b.stats.received;
    until(g, () => b.stats.received > followup, J | A | U, 0, 30);
    assert.equal(b.combo, 2, `fighter ${id}, spacing ${distance}: true two-hit route`);
    assert.ok(upTiltZone >= 0 && upTiltZone <= 1);
  }
});
test("down air launches high enough for a grounded up-tilt chase", () => {
  for (const id of [0, 1, 2]) for (const distance of [0, 12, 24]) {
    const g = duel(distance, id), [a, b] = g.p;
    Object.assign(a, { state: "fall", platform: -1, y: 175, vy: 1.5, jumps: 1 });
    const initial = b.stats.received;
    step(g, A | D, 0);
    until(g, () => b.stats.received > initial, 0, 0, 35);
    assert.ok(b.ny < -0.98, "down air's natural launch is strongly upward");
    while (g.stop) step(g, 0, 0);
    until(
      g,
      () => a.platform === 0 && ["idle", "walk", "run"].includes(a.state),
      0,
      0,
      60,
    );
    const beforeFollowup = b.stats.received;
    step(g, A | U, 0);
    until(g, () => b.stats.received > beforeFollowup, 0, 0, 45);
    assert.equal(b.combo, 2, `fighter ${id}, spacing ${distance}: down air into up slash`);
  }
});
test("up and jump can share a physical binding and resolve to simultaneous actions", () => {
  const keys = ["ArrowLeft", "ArrowRight", "KeyZ", "ArrowDown", "KeyZ", "KeyX", "ShiftLeft"];
  assert.equal(inputMask("KeyZ", keys), U | J);
  assert.equal(inputMask("ShiftRight", keys), S);
});
test("dash jump preserves momentum, backward jump preserves facing", () => {
  const g = duel();
  step(g, R, 0);
  step(g, 0, 0);
  step(g, R, 0);
  run(g, rules.squat + 2, J | R);
  assert.ok(g.p[0].vx > 4);
  assert.ok(g.p[0].vy < 0);
  const h = duel();
  run(h, rules.squat + 2, J | L);
  assert.equal(h.p[0].face, 1);
  assert.ok(h.p[0].vx < 0);
});
test("jump squat, commitment to short hop, full hop, double jump, landing reset", () => {
  const g = duel(),
    a = g.p[0];
  step(g, J, 0);
  assert.equal(a.state, "squat");
  near(a.y, 231);
  // The jump may be released and re-held well before the longer squat ends;
  // the first release commits to a short hop.
  step(g, 0, 0);
  run(g, rules.squat - 1, J);
  near(a.y, 231 - 4.5);
  const h = duel(),
    f = h.p[0];
  run(h, rules.squat + 1, J);
  near(f.y, 231 - 6.6);
  step(h, 0, 0);
  const y = f.y;
  step(h, J, 0);
  near(f.y, y - 5.8);
  assert.equal(f.jumps, 0);
  step(h, 0, 0);
  step(h, J, 0);
  assert.ok(f.vy > -5.5);
  until(h, () => f.state === "land");
  assert.equal(f.jumps, 1);
  assert.equal(f.platform, 0);
});
test("fresh down after apex triggers fast fall, even in an aerial, until landing", () => {
  const g = duel(),
    f = g.p[0];
  run(g, rules.squat + 2, J);
  run(g, 24, D);
  assert.ok(f.vy >= 0 && !f.fast);
  step(g, 0, 0);
  step(g, A | D, 0);
  assert.equal(f.move, "dair");
  assert.ok(!f.fast);
  step(g, 0, 0);
  step(g, D, 0);
  near(f.vy, 7.2);
  assert.ok(f.fast);
  until(g, () => f.state === "land");
  assert.ok(!f.fast);
  assert.equal(f.left, moves.dair.lag);
});
test("launch angles and per-move force send most sword hits higher", () => {
  const expected: Record<string, [number, number]> = {
    jab: [24, 1.04], second: [24, 1.04], third: [39, 1.04],
    forward: [45, 1.2], up: [87, 1.62], low: [20, 1.04],
    rush: [50, 1.05], nair: [45, 1.04], fair: [50, 1.05],
    bair: [30, 1.05], uair: [87, 1.02], dair: [82, 0.75],
  };
  for (const [name, [angle, force]] of Object.entries(expected)) {
    assert.equal(moves[name].angle, angle, name);
    assert.equal(moves[name].force, force, name);
  }
  assert.ok(Math.sin((moves.jab.angle * Math.PI) / 180) > Math.sin((20 * Math.PI) / 180));
  assert.ok(Math.sin((moves.dair.angle * Math.PI) / 180) > Math.sin((-75 * Math.PI) / 180));
  assert.equal(moves.uair.to - moves.uair.from, -180);
});
test("moving platform carries, low attack takes priority, fresh down drops through only one surface", () => {
  const g = duel(120, 1, 2),
    f = g.p[0];
  f.platform = 2;
  f.x = 80;
  for (let i = 0; i < 120; i++) {
    step(g, 0, 0);
    assert.equal(f.y, g.platforms[2].y);
  }
  step(g, D | A, 0);
  assert.equal(f.move, "low");
  assert.equal(f.platform, 2);
  run(g, 30);
  step(g, D, 0);
  assert.equal(f.platform, -1);
  until(g, () => f.platform === 0);
  near(f.y, 231);
});
test("jump crosses platform from below, lands on its top, walks off", () => {
  const g = duel(100, 1, 0),
    f = g.p[0];
  f.x = 128;
  run(g, 22, J);
  assert.ok(f.y < g.platforms[1].y);
  until(g, () => f.platform === 1);
  near(f.y, 179);
  until(g, () => f.platform === -1, R);
  until(g, () => f.platform === 0);
});
test("all directional attacks use authored active windows and constant blade length", () => {
  for (const [name, mask] of Object.entries({
    jab: A,
    forward: A | R,
    up: A | U,
    low: A | D,
    nair: J | A,
    fair: J | A | R,
    bair: J | A | L,
    uair: J | A | U,
    dair: J | A | D,
  })) {
    const g = duel(180),
      f = g.p[0],
      m = moves[name];
    run(g, m.lag ? rules.squat + 2 : 1, mask);
    assert.equal(f.move, name);
    assert.equal(f.face, 1);
    // Simultaneous Jump + Attack is buffered through jump squat. Start the
    // authored-window assertion at the first pose tick, not at takeoff.
    if (m.lag) {
      f.t = 1;
      f.left = m.startup + m.active + m.recovery - 1;
      f.previous = f.blade = pose(f);
    }
    for (let n = 1; n <= m.startup + m.active + m.recovery; n++) {
      const { hand, tip, active } = f.blade;
      assert.equal(
        active,
        n > m.startup && n <= m.startup + m.active,
        name + " " + n,
      );
      near(Math.hypot(hand.x - tip.x, hand.y - tip.y), bladeLength + (name === "low" ? 13 : name === "forward" ? 7 : 0) * Math.min(1,n/m.startup,(m.startup+m.active+m.recovery-n)/m.recovery));
      assert.deepEqual(f.blade, pose(f));
      step(g, 0, 0);
    }
    assert.notEqual(f.state, "attack");
  }
});
test("air hitboxes sweep front, rear, overhead and below, no disjoint phantom range", () => {
  for (const [mask, x, y, hit] of [
    [A, 24, 0, 1],
    [A, -24, 0, 1],
    [A | R, 28, 2, 1],
    [A | R, -28, 2, 0],
    [A | L, -28, 5, 1],
    [A | L, 28, 5, 0],
    [A | U, -10, -24, 1],
    [A | D, 0, 40, 1],
    [A | R, 64, 5, 0],
  ]) {
    const g = duel(x),
      [a, b] = g.p;
    for (const [f, pos] of [
      [a, 130],
      [b, 130 + y],
    ] as const)
      Object.assign(f, { state: "fall", y: pos, platform: -1 });
    step(g, mask, 0);
    run(g, 18);
    assert.equal(a.stats.sword, hit, [mask, x, y].join(","));
    if (mask === (A | D)) assert.ok(b.ny < 0, "down-air launches upward");
    if (hit && mask === (A | L)) assert.ok(b.nx < 0);
  }
});
test("late aerial landing autocancels, early landing pays attack-specific lag", () => {
  for (const late of [false, true]) {
    const g = duel(100),
      f = g.p[0];
    Object.assign(f, { state: "fall", y: 65, platform: -1 });
    run(g, late ? 25 : 6, A | R);
    f.y = 230;
    f.vy = 2;
    step(g, 0, 0);
    assert.equal(f.left, late ? rules.land : moves.fair.lag);
  }
});
test("continuous capsule sweep catches crossing trajectories missed at both endpoints", () => {
  const blade = (x: number): Blade => ({
    hand: { x, y: 5 },
    tip: { x, y: 35 },
    active: true,
  });
  const a = { x: 110, y: 30, r: 5 },
    b = { x: -20, y: 30, r: 5 };
  const c = sweep(blade(0), blade(90), a, b);
  assert.ok(c && c.time > 0 && c.time < 1);
  near(c.u, 25 / 30);
  assert.ok(!sweep(blade(0), blade(0), a, a));
  assert.ok(!sweep(blade(90), blade(90), b, b));
  const nearBase = { x: 15, y: 9, r: 4 },
    nearTip = { x: 25, y: 34, r: 5 };
  const first = contact(
    blade(0),
    blade(60),
    [nearTip, nearBase],
    [nearTip, nearBase],
  );
  assert.ok(first && first.u < 0.35);
});
test("crouch lowers hurt circles, angled strikes have different poses", () => {
  const g = duel(),
    a = g.p[0],
    y = hurt(a)[0].y;
  step(g, D, 0);
  assert.ok(hurt(a)[0].y > y);
  const h = duel();
  run(h, 9, A | R | U);
  const l = duel();
  run(l, 9, A | R | D);
  assert.ok(h.p[0].blade.tip.y < l.p[0].blade.tip.y);
});
test("same collision, opposite sweetspots. Neutral fighter has no multiplier", () => {
  for (const [d, damages] of [
    [12, [14, 13, 16]],
    [24, [14, 13, 15]],
    [43, [17, 13, 14]],
  ] as const) {
    for (const [id, dmg] of damages.entries()) {
      const g = duel(d, id),
        [a, b] = g.p;
      until(g, () => !!g.stop, R | A);
      assert.equal(100 - b.hp, dmg);
      assert.ok(a.zone >= 0 && a.zone <= 1);
      assert.equal(a.stats.sweet, +((id === 0 && d === 43) || (id === 2 && d >= 12 && d <= 24)));
      assert.equal(g.stop, rules.freeze.strong);
      if (a.stats.sweet) assert.ok(b.left >= 36 && b.left <= 46);
      run(g, 25, R | A);
      assert.equal(a.stats.sword, 1);
    }
  }
});
test("DI samples final hitstop frame, preserves magnitude and follows normalized 65/35 mix", () => {
  for (const key of [0, U, U | R, L, D]) {
    const g = duel(),
      b = g.p[1];
    until(g, () => !!g.stop, A | R);
    const { x, y, left, power, nx, ny } = b;
    run(g, g.stop - 1, 0, D);
    step(g, 0, key);
    assert.equal(b.x, x);
    assert.equal(b.y, y);
    assert.equal(b.left, left);
    const dx = Number(!!(key & R)) - Number(!!(key & L)),
      dy = Number(!!(key & D)) - Number(!!(key & U)),
      n = Math.hypot(dx, dy) || 1;
    const vx = 0.65 * nx + (0.35 * dx) / n,
      vy = 0.65 * ny + (0.35 * dy) / n;
    near(Math.hypot(b.vx, b.vy), power);
    near(b.vx, (power * vx) / Math.hypot(vx, vy));
    near(b.vy, (power * vy) / Math.hypot(vx, vy));
    step(g, 0, 0);
    assert.ok(Math.abs(b.vx) < Math.abs((vx * power) / Math.hypot(vx, vy)));
  }
});
test("bubble blocks once per swing, finite push, release, regen and break lockout", () => {
  const g = duel(50),
    [a, b] = g.p;
  until(g, () => !!g.stop, A, S);
  assert.equal(b.stats.blocks, 1);
  assert.ok(b.vx > 0 && a.vx < 0);
  run(g, 18, A, S);
  assert.equal(b.hp, 100);
  assert.equal(b.stats.blocks, 1);
  step(g, 0, 0);
  assert.equal(b.state, "release");
  run(g, 65);
  assert.equal(b.shield, b.maxShield);
  until(g, () => !!b.broken, 0, S, 430);
  assert.equal(b.broken, 60);
  assert.equal(b.state, "paralyzed");
  run(g, 59, 0, S);
  assert.equal(b.broken, 1);
  assert.notEqual(b.state, "shield");
  step(g, 0, S);
  assert.equal(b.state, "shield");
});
test("down tilt removes twice the normal shield durability for its damage", () => {
  const g = duel(20), b = g.p[1];
  until(g, () => b.stats.blocks === 1, A | D, S);
  assert.ok(
    b.maxShield - b.shield >= moves.low.damage * 1.8 * 2,
    "down tilt costs at least twice its damage-scaled guard amount (plus drain during startup)",
  );
});
test("fresh shield techs floor impact, holding too early fails", () => {
  for (const fresh of [false, true]) {
    const g = duel(),
      f = g.p[0];
    Object.assign(f, { state: "hit", left: 25, y: 190, vy: 1, platform: -1 });
    run(g, 12, fresh ? 0 : S);
    run(g, 6, S);
    assert.equal(f.stats.techs, +fresh);
  }
});
function chain() {
  const g = duel();
  for (let n = 0; n < 40 && !g.p[0].stats.combos; n++)
    step(g, n % 2 ? 0 : A, n === 22 ? R : 0);
  assert.equal(g.p[1].hp, 81);
  assert.equal(g.p[1].combo, 3);
  assert.equal(g.p[0].move, "third");
  return g;
}
test("jab links require fresh presses and a third hit does not grant a combo dash", () => {
  const held = duel();
  run(held, 45, A);
  assert.equal(held.p[1].hp, 95);
  const g = chain(),
    f = g.p[1];
  step(g, 0, R);
  run(g, g.stop);
  step(g, 0, 0);
  const combo = f.combo;
  step(g, 0, R);
  assert.equal(f.state, "hit");
  assert.equal(f.combo, combo);
  assert.equal(f.invuln, 0);
});
test("combo count resets when hitstun ends normally", () => {
  const h = chain();
  run(h, 65);
  assert.equal(h.p[1].combo, 0);
});
test("fractional repeated up-air hitstun always recovers on all nine fighters", () => {
  // Rei's interpolated blade-region damage produces fractional stun values.
  // Recreate two real up-air contacts at the same close spacing, then leave
  // the defender grounded and verify the timer completes and inputs work.
  for (let attackerId = 0; attackerId < roster.length; attackerId++) {
    const defenderId = (attackerId + 1) % roster.length;
    const g = create(attackerId, defenderId, true, 1), [attacker, defender] = g.p;
    g.phase = "fight";
    const upAir = () => {
      Object.assign(attacker, {
        state: "attack", move: "uair", t: 5, left: 20,
        platform: 0, x: 200, y: 231, face: 1, spent: false,
      });
      attacker.previous = attacker.blade = pose(attacker);
      Object.assign(defender, { platform: 0, x: 215, y: 231, vx: 0, vy: 0 });
      step(g, 0, 0);
      assert.equal(defender.state, "hit", `fighter ${defenderId} was hit`);
      while (g.stop) step(g, 0, 0);
    };
    upAir();
    upAir();
    assert.equal(defender.combo, 2, `fighter ${defenderId} received both up airs`);
    assert.ok(Number.isInteger(defender.left), `fighter ${defenderId} hitstun is whole frames`);
    let frames = 0;
    while (defender.state === "hit" && frames++ < 60) step(g, 0, 0);
    assert.notEqual(defender.state, "hit", `fighter ${defenderId} exits grounded hitstun`);
    assert.ok(frames <= 46, `fighter ${defenderId} recovers within authored maximum hitstun`);
    step(g, 0, K.right);
    assert.ok(defender.vx > 0, `fighter ${defenderId} can move after hitstun`);
  }
});
test("simultaneous lethals replay, sudden death and first to two preserve stage", () => {
  const g = duel(20, 1, 3);
  g.training = false;
  g.p.forEach((f) => (f.hp = 1));
  run(g, 5, A, A);
  assert.equal(g.winner, -1);
  run(g, 220);
  assert.equal(g.stage, 3);
  assert.equal(g.p[1].hp, 100);
  g.timer = 1;
  step(g, 0, 0);
  assert.equal(g.phase, "fight");
  assert.equal(g.suddenDeath, true);
  g.p[1].x = g.p[0].x + 20;
  run(g, 5, A);
  assert.equal(g.wins[0], 1);
  run(g, 220);
  g.timer = 1;
  g.p[1].hp = 90;
  run(g, 101);
  assert.equal(g.phase, "over");
  assert.equal(g.winner, 0);
});
test("best-of-five waits for three wins and reports exact round HP", () => {
  const g = create(1, 0, false, 8, 5, [2, 3]);
  assert.equal(g.bestOf, 5);
  assert.deepEqual(g.costumes, [2, 3]);
  g.p[0].hp = 63;
  g.p[1].hp = 0;
  g.phase = "fight";
  step(g, 0, 0);
  assert.deepEqual(g.report.rounds[0].health, [63, 0]);
  assert.equal(g.report.rounds[0].winner, 0);
  assert.equal(g.phase, "end");
  g.wins[0] = 2;
  g.wait = 1;
  step(g, 0, 0);
  assert.equal(g.phase, "intro", "best of five continues at two wins");
  assert.equal(g.bestOf, 5);
  assert.deepEqual(g.costumes, [2, 3]);
  assert.equal(g.report.rounds.length, 1);
  g.wins[0] = 3;
  g.phase = "end";
  g.wait = 1;
  step(g, 0, 0);
  assert.equal(g.phase, "over");
});
test("seeded input stress on all layouts, serialized replay and bounds", () => {
  let seed = 873;
  const next = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 25;
  for (let stage = 0; stage < stages.length; stage++) {
    const g = duel(70, stage % roster.length, stage);
    let h = JSON.parse(JSON.stringify(g));
    for (let t = 0; t < 5000; t++) {
      const a = next(),
        b = next();
      step(g, a, b);
      step(h, a, b);
      if (t % 240 === 0) {
        assert.equal(JSON.stringify(h), JSON.stringify(g));
        h = JSON.parse(JSON.stringify(g));
      }
      for (const f of g.p) {
        const edge = bounds(stage);
        const maxY = stage === boatStage ? 302 : 231;
        assert.ok(f.x >= edge.min && f.x <= edge.max && f.y >= 40 && f.y <= maxY);
        assert.ok(f.shield >= 0 && f.shield <= f.maxShield && f.hp > 0 && f.hp <= 100);
        assert.ok(f.jumps >= 0 && f.jumps <= roster[f.id].jumps);
        if (f.platform >= 0) assert.equal(f.y, g.platforms[f.platform].y);
      }
    }
  }
});

test("all large and moving stage layouts remain deterministic and safe-bounded", () => {
  assert.equal(stages.length, 15);
  for (const id of [2, 6, 7, 10]) {
    const first = platforms(id, 360), replay = platforms(id, 360);
    assert.deepEqual(first, replay);
    assert.ok(first.length >= (id === 2 ? 4 : id === 10 ? 5 : 6));
    assert.notDeepEqual(first, platforms(id, 0));
    for (const p of first) {
      assert.ok(p.x >= 0 && p.x + p.w <= stageWidth(id));
      assert.ok(p.y >= 40 && p.y <= 231);
    }
  }
  for (const id of [9, 10, 11]) {
    assert.equal(stageWidth(id), 480, "former vine stages keep their compact camera width");
    assert.ok(platforms(id, 0).length >= 4);
    for (const p of platforms(id, 0)) assert.ok(p.x >= 0 && p.x + p.w <= 480);
  }
  assert.notDeepEqual(platforms(10, 0), platforms(10, 360), "Wisteria Pavilion's high perch moves on simulation time");
  const camp = platforms(12, 0);
  assert.equal(stages[12], "Stillwater Eyrie");
  assert.equal(camp.length, 6);
  assert.ok(camp[1].y < camp[3].y && camp[2].y < camp[4].y, "high outer roosts sit above lower approach terraces");
  assert.ok(camp[1].x < 120 && camp[2].x + camp[2].w > 350, "the separated outer roosts invite long defensive resets");
  const deck = platforms(boatStage, 0);
  assert.equal(deck.length, 5);
  assert.equal(deck[0].x, 34);
  assert.equal(deck.at(-1)!.x + deck.at(-1)!.w, 416);
});

test("former vine stages have no climbing state or jump refresh", () => {
  for (const stage of [9, 10, 11]) {
    const g = duel(180, 0, stage), f = g.p[0], x = stage === 9 ? 240 : 180;
    f.x = x;
    f.platform = -1;
    f.y = 171;
    f.vy = 0;
    f.jumps = 0;
    step(g, U, 0);
    assert.notEqual(f.state, "climb");
    assert.equal(f.jumps, 0, "Up no longer catches a vine or restores a jump");
  }
});

test("Tidebound Junk gives time to recover and only rings out after the fighter leaves the screen", () => {
  const g = create(0, 1, false, boatStage);
  g.phase = "fight";
  g.p[0].x = 33;
  step(g, 0, 0);
  assert.equal(g.p[0].hp, 100, "leaving the deck is not an immediate knockout");
  g.p[0].x = -10;
  g.p[0].platform = -1;
  g.p[0].y = 207;
  g.p[0].vy = 0;
  step(g, 0, 0);
  assert.equal(g.p[0].hp, 100, "a partially visible fighter can still recover");
  g.p[0].x = -25;
  step(g, 0, 0);
  assert.equal(g.p[0].hp, 0);
  assert.equal(g.winner, 1);
});

test("moving surface cannot interrupt normal hitstun", () => {
  const g = duel(50, 1, 2),
    f = g.p[0];
  Object.assign(f, {
    state: "hit",
    left: 24,
    x: 80,
    y: g.platforms[2].y,
    platform: 2,
  });
  step(g, R, 0);
  step(g, 0, 0);
  f.platform = -1;
  run(g, 11, R);
  assert.equal(f.state, "hit");
  assert.equal(f.invuln, 0);
});
test("input buffers expire after five action ticks, held attack never repeats", () => {
  for (const mask of [J, S, A])
    for (const left of [4, 5]) {
      const g = duel(100),
        f = g.p[0];
      Object.assign(f, { state: "land", left });
      step(g, mask, 0);
      run(g, left);
      assert.equal(
        f.state,
        left === 5
          ? "idle"
          : mask === S
            ? "shield"
            : mask === J
              ? "squat"
              : "attack",
      );
    }
});

test("Blade steering changes starts and reversals only in the intended movement mode", () => {
  for (const id of [0, 1, 2, 9]) {
    const g = duel(110, id), f = g.p[0];
    const wind = id === 9 ? 1.06 : 1;
    step(g, R, 0);
    near(f.vx, .65 * wind * (id === 2 ? .8 : 1));
    run(g, 5, R);
    near(f.vx, 1.8 * wind);
    step(g, L, 0);
    near(f.vx, (1.8 - 1.22 * (id === 2 ? .8 : 1)) * wind);
    f.vx = 0;
    run(g, 8, J);
    assert.equal(f.platform, -1);
    step(g, R, 0);
    near(f.vx, .2 * wind * (id === 0 ? .8 : 1));
    run(g, 16, R);
    const cap = 2.5 * wind * (id === 9 ? 1.2 : 1);
    near(f.vx, cap);
    step(g, L, 0);
    near(f.vx, cap - .27 * wind * wind * (id === 0 ? .8 : 1));
  }
});

test("Blade power ramps from center and scales real launch once", () => {
  for (const id of [0, 2, 9]) {
    for (let i = 0; i <= 100; i++) {
      const offset = (i - 50) / 50;
      near(bladeMultiplier(id, i / 100), 1 + .2 * (id === 9 ? 1 : Math.max(0, id === 0 ? offset : -offset)));
    }
    for (const d of [12, 24, 36]) {
      const g = duel(d, id), base = duel(d);
      for (const game of [g, base]) until(game, () => !!game.stop, R | A);
      const mult = bladeMultiplier(id, g.p[0].zone);
      near(g.p[1].power, base.p[1].power * mult, .005);
      const opening = Math.round(moves.forward.damage * mult * 1.1);
      assert.equal(100 - g.p[1].hp, id === 9 ? Math.round(opening / 2) : opening);
    }
  }
});

test("fresh attacks chain through misses and held guard", () => {
  for (const guard of [0, S]) {
    const g = duel(guard ? 20 : 180);
    for (const move of ["jab", "second", "third"]) {
      step(g, A, guard);
      until(g, () => g.p[0].move === move && g.p[0].t >= 7 && !g.stop, 0, guard);
    }
    assert.equal(g.p[1].hp, 100);
    if (guard) assert.equal(g.p[1].stats.blocks, 3);
  }
});

test("Karasu can release after takeoff for a short hop", () => {
  const tap = duel(180, 9), held = duel(180, 9);
  run(tap, 4, J);
  run(held, 5, J);
  assert.equal(tap.p[0].state, "rise");
  step(tap, 0, 0);
  assert.ok(tap.p[0].short && tap.p[0].vy > held.p[0].vy);
});

test("all five Tidebound planks block drops and allow walking across seams", () => {
  const g = create(0, 1, true, boatStage);
  assert.deepEqual(g.platforms.map(p => p.y), [190,207,216,207,190]);
  const [a,b] = g.p;
  for (const [platform,p] of g.platforms.entries()) {
    Object.assign(a,{platform, x:p.x + p.w/2, y:p.y});
    step(g, D, 0);
    assert.equal(a.platform, platform);
    assert.equal(a.state, "crouch");
    step(g, 0, 0);
  }
  Object.assign(a,{platform:0, x:48, y:190});
  Object.assign(b,{platform:4, x:409, y:190});
  const walked = new Set<number>();
  for (let n=0; n<200; n++) {
    step(g,R,0);
    walked.add(a.platform);
  }
  assert.deepEqual([...walked], [0,1,2,3,4]);
});

test("Blade up tilts confirm into aerials and cannot chain into another up tilt", () => {
  for (const id of [0,2,3]) for (const aerial of [false,true]) {
    const g = duel(12,id), [a,b] = g.p;
    until(g, () => !!b.bladeLauncher, A|U);
    assert.equal(b.left,33);
    assert.equal(b.vx,0);
    run(g,g.stop);
    for(let n=0;n<40 && b.state==="hit" && b.combo===1;n++)
      step(g,aerial ? (n < 6 ? J : A|U) : n%2 ? 0 : A|U,0);
    assert.equal(a.stats.sword,aerial?2:1);
    if(aerial) assert.equal(a.move,"uair");
  }
});

test("Blade down tilt gives a forgiving true neutral air without a true second low", () => {
  for (const id of [0,2,3]) for (const distance of [12,22,32,38]) {
    const g = duel(distance,id), [a,b] = g.p;
    until(g, () => b.bladeLauncher === "low", A|D);
    assert.equal(b.vx,0);
    assert.equal(b.vy,-5.55);
    run(g,g.stop,0,R);
    for (const delay of [1,4,8]) {
      const follow = structuredClone(g);
      run(follow,a.left+delay);
      run(follow,6,J);
      until(follow,()=>follow.p[1].combo===2,A,0,10);
      assert.equal(follow.p[0].move,"nair");
    }
    for (let t=0;t<45 && b.state==="hit";t++) step(g,t%2 ? 0 : A|D,0);
    assert.equal(a.stats.sword,1);
    assert.equal(b.platform,-1);
    assert.notEqual(b.state,"hit");
    step(g,0,J);
    assert.equal(b.state,"rise");
  }
});

test("Aki takes normal hits from jabs, tilts, dash attack and grounded Gale", () => {
  for (const [id, input, move] of [[3,A,"jab"],[3,A|U,"up"],[3,A|D,"low"],[3,A|R,"forward"],
      [3,A|R,"rush"],[7,K.dash|S,"gale"]] as const) {
    const g = duel(move === "rush" ? 43 : 16,id);
    if (move === "rush") g.p[0].state = "run";
    until(g,()=>!!g.stop,input,D);
    if (move !== "gale") assert.equal(g.p[0].move,move);
    assert.equal(g.p[1].state,"hit",move);
    assert.ok(!g.p[1].groundedCancel);
    assert.ok(g.p[1].left > 0);
  }
});

test("Aki holds crouch through aerial hitstop and can punish immediately", () => {
  for (const [id, move] of [[3,A],[3,A|R],[9,A],[1,A|D]]) {
    const normal = duel(16,id), crouch = duel(16,id);
    for (const game of [normal,crouch]) Object.assign(game.p[0],{y:212,platform:-1,state:"fall"});
    until(normal,()=>!!normal.stop,move);
    until(crouch,()=>!!crouch.stop,move,D);
    const b = crouch.p[1];
    assert.equal(b.stats.received,normal.p[1].stats.received/2);
    assert.equal(crouch.stop, normal.stop);
    assert.equal(b.state,"crouch");
    assert.equal(b.left,0);
    assert.equal(b.vy,0);
    assert.equal(b.vx,2);
    run(crouch,crouch.stop,0,D);
    step(crouch,0,D|A);
    assert.equal(b.move,"low");
    assert.equal(b.platform,0);
  }
});

test("only boosted Rei and Ren contacts stun a crouching Aki", () => {
  for (const id of [0,2]) for (const distance of [13,37]) {
    const g = duel(distance,id);
    Object.assign(g.p[0],{y:212,platform:-1,state:"fall"});
    until(g,()=>!!g.stop,A,D);
    const strong = id === 0 ? distance === 37 : distance === 13;
    assert.equal(g.p[0].stats.sweet,Number(strong));
    const b = g.p[1];
    assert.equal(b.state,strong ? "hit" : "crouch");
    if (strong) assert.equal(b.left,22);
    run(g,g.stop+2,0,D);
    assert.equal(b.platform,0);
  }
});

test("break armor prevents launch and lethal damage through frame 20 only", () => {
  for (const frame of [20,21]) {
    const g = duel(16,3), b = g.p[1];
    g.training = false;
    b.hp = 3;
    b.shield = .1;
    b.regen = 10;
    step(g,0,S);
    assert.equal(b.broken,60);
    run(g,frame-moves.jab.startup-1);
    until(g,()=>!!g.stop || g.phase==="end",A);
    assert.equal(60-b.broken,frame);
    if(frame===20) {
      assert.equal(b.hp,1);
      assert.equal(b.state,"paralyzed");
      run(g,g.stop);
      assert.equal(b.broken,40);
    } else assert.equal(b.hp,0);
  }
});

test("linked wall lows and two complete jab strings launch into actionable air", () => {
  for (const training of [true, false]) for (const low of [true, false]) {
    const g = create(1, 9, training, 1);
    g.phase = "fight";
    g.wait = 0;
    const [a, b] = g.p;
    const side = training ? 1 : -1;
    b.x = training ? 450 : 30;
    a.x = b.x - side * 22;
    a.face = side;
    b.face = -side;
    for (let n = 0; n < 100 && !g.events.some(e => e.type === "escape"); n++)
      step(g, n % 2 ? 0 : A | (low ? D : 0), 0);
    assert.equal(a.stats.sword, low ? 3 : 6);
    assert.equal(b.state, "rise");
    assert.equal(b.left, 0);
    assert.equal(b.vx, 0);
    assert.equal(b.platform, -1);
    assert.equal(b.combo, 0);
    run(g, g.stop);
    for (const input of [A, J, S, K.dash]) {
      const copy = structuredClone(g);
      step(copy, 0, input);
      const victim = copy.p[1];
      if (input === J) assert.equal(victim.jumps, b.jumps - 1);
      else assert.equal(victim.state, input === A ? "attack" : input === S ? "shield" : "dash");
    }
    assert.ok(a.flick);
    const startX = b.x;
    run(g,4);
    assert.ok(a.blade.tip.y < a.y - 48);
    assert.equal(a.blade.active,false);
    until(g, () => b.vy >= 0);
    assert.equal(b.x, startX);
    const jump = duel(180);
    until(jump, () => jump.p[0].platform < 0, J);
    until(jump, () => jump.p[0].vy >= 0);
    step(jump, J, 0);
    until(jump, () => jump.p[0].vy >= 0);
    assert.ok(b.y < jump.p[0].y - 40);
  }
});

test("midstage lows and separate wall combos never accumulate an escape", () => {
  for (const wall of [false, true]) {
    const g = duel(22), [a,b] = g.p;
    if (wall) { a.x = 428; b.x = 450; }
    else g.ruleset.knockback = 0.25;
    for (let n = 0; n < 50; n++) {
      step(g, n % 2 ? 0 : A | D, 0);
      assert.ok(!g.events.some(e => e.type === "escape"));
      if (wall && n === 22) run(g, 50);
    }
    assert.ok(a.stats.sword >= 3);
  }
});

test("alternating jabs and lows cannot restart the escape count", () => {
  for (const sequence of ["ljlj", "jljl", "lljj", "jjjlj", "ljll", "jjjjjj"]) {
    for (const wall of [true, false]) {
      const g = duel(22), [a,b] = g.p;
      if (wall) { a.x = 428; b.x = 450; }
      else g.ruleset.knockback = .25;
      let next = 0;
      for (let frame = 0; frame < 135; frame++) {
        const move = !g.stop && !a.left ? sequence[next++] : undefined;
        step(g, move === "l" ? D | A : move === "j" ? A : 0, 0);
        if (g.events.some(e => e.type === "escape")) break;
      }
      assert.equal(a.stats.sword, sequence.length, sequence);
      assert.equal(b.state, "rise", sequence);
      assert.equal(b.left, 0);
      assert.ok(a.flick);
      assert.equal(b.loopPressure, undefined);
    }
  }
});

test("only Daigo's three tilts gain rounded 10% recovery", () => {
  for (const id of [6, 9]) for (const direction of [0, R, U, D]) {
    const g = duel(150, id), f = g.p[0];
    if (id === 9) g.ruleset.preset = "challenge-master";
    step(g, direction | A, 0);
    const m = moves[f.move];
    const extra = id === 6 && direction ? Math.round(m.recovery * .1) : 0;
    assert.equal(f.left, m.startup + m.active + m.recovery + extra - 1);
  }
});

test("Daigo and Karasu split launch direction evenly and drift slightly in hitstun", () => {
  for (const id of [6, 9]) {
    const g = duel(150, id), f = g.p[0];
    Object.assign(f, {state:"hit", platform:-1, t:0, left:20, y:140, nx:1, ny:0, power:4, vx:4, vy:0});
    g.stop = 1;
    step(g, U, 0);
    near(f.vx, Math.SQRT2 * 2);
    near(f.vy, -Math.SQRT2 * 2);
    const neutral = structuredClone(g);
    step(neutral, 0, 0);
    step(g, L | D, 0);
    near(f.x - neutral.p[0].x, -.08 / Math.SQRT2);
    near(f.y - neutral.p[0].y, .08 / Math.SQRT2);
    assert.equal(f.state, "hit");
    assert.equal(f.invuln, 0);
    assert.equal(f.left, neutral.p[0].left);
    Object.assign(f, {t:0, vx:4, vy:0});
    g.stop = 1;
    step(g, L, 0);
    near(f.vx, 4);
    near(f.vy, 0);
  }
});

test("Tsubame ladders up tilt into two up airs", () => {
  const g = duel(16, 5);
  for (let t = 0; t < 90; t++) {
    const input = [0,39,78].includes(t) ? U | A : (t >= 30 && t < 39) || t === 65 ? J : 0;
    step(g, input, 0);
  }
  assert.equal(g.report.bestCombo[0], 3);
});

test("Tsubame doubles grounded shield costs including blocks", () => {
  function cost(id: number, attack: boolean, air = false) {
    const g = duel(24);
    const target = g.p[1];
    target.id = id;
    if (air) Object.assign(target, {state:"fall", platform:-1, y:110});
    run(g, 9, attack ? A : 0, S);
    return target.maxShield - target.shield;
  }
  near(cost(5,false), 2 * cost(4,false));
  assert.ok(cost(5,true) > cost(5,false));
  near(cost(5,true), 2 * cost(4,true));
  near(cost(5,false,true), cost(4,false,true));
});

test("Karasu hitstun and Combo ∞ scale independently, including blade launchers", () => {
  function launch(id:number, combo:number) {
    const g = duel(16, 0);
    g.p[1].id=id;
    g.ruleset.cheats={...noCheats,combo};
    until(g,()=>g.p[1].state==="hit", U|A);
    return g.p[1];
  }
  const base=launch(1,0);
  assert.equal(launch(9,0).left,Math.ceil(base.left*1.25));
  for (const scale of [.05,2,10]) {
    const hit=launch(1,scale);
    near(hit.power,base.power*scale**.01);
    assert.equal(hit.left,Math.ceil(base.left*scale));
  }
});

test("Forever Platform retains Gale surfaces after jumping away", () => {
  const g=duel(120,7), [kaze,target]=g.p;
  g.ruleset.cheats={...noCheats,permanent:true};
  Object.assign(kaze,{x:200,y:205,platform:-1,state:"dash",move:"gale",t:4,left:8});
  Object.assign(target,{x:224,y:205,platform:-1,state:"fall"});
  until(g,()=>kaze.state==="galePlant");
  run(g,12);
  run(g,9,J);
  assert.equal(kaze.platform,-1);
  assert.equal(g.galePlatforms.length,1);
  assert.equal(g.platforms[1].owner,0);
});

const noCheats = {
  permanent:false, combo:0, gravity:0, jumps:false, vampire:false, glass:false, turbo:false
};

test("custom gravity and Infinite Jumps work together beyond the ordinary jump limit", () => {
  const g=duel(120), f=g.p[0];
  g.ruleset.cheats={...noCheats,gravity:.25,jumps:true};
  Object.assign(f,{state:"fall",platform:-1,y:160,jumps:0,vy:0});
  step(g,0,0);
  near(f.vy,rules.gravity/4);
  for(let i=0;i<3;i++) {
    step(g,J,0);
    assert.ok(f.vy < -5);
    step(g,0,0);
  }
});

test("Vampire heals on contact, Turbo shortens recovery and Glass Guard breaks on block", () => {
  const g=duel(22), base=duel(22);
  g.ruleset.cheats={...noCheats,vampire:true,turbo:true,glass:true};
  g.p[0].hp=50;
  until(g,()=>g.p[1].state==="hit",A);
  until(base,()=>base.p[1].state==="hit",A);
  near(g.p[0].hp,50+(100-g.p[1].hp)/2);
  assert.equal(g.p[0].left,Math.ceil(base.p[0].left/2));
  const guard=duel(22);
  guard.ruleset.cheats=g.ruleset.cheats;
  run(guard,9,A,S);
  assert.ok(guard.p[1].broken>0);
});

test("Combo ∞ scales directional input relative to the original launch vector", () => {
  for(const combo of [.05,1,2,10]) {
    const g=duel(120), f=g.p[1];
    g.ruleset.cheats={...noCheats,combo};
    Object.assign(f,{state:"hit",t:0,left:20,nx:1,ny:0,power:5});
    g.stop=1;
    step(g,0,U);
    near(-f.vy/f.vx,combo*.35/.65,.01);
    near(Math.hypot(f.vx,f.vy),5);
  }
});
