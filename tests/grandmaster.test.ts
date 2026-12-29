import test from "node:test";
import assert from "node:assert/strict";
import { create, step } from "../shared/sim";
import { K } from "../shared/api";
import { grandmaster } from "../shared/cpu";

test("Grandmaster CPU is deterministic and does not spend Gale during the opening approach",()=>{
  const a=create(0,9,false,1),b=create(0,9,false,1);a.phase=b.phase="fight";
  const aiA=grandmaster(4401),aiB=grandmaster(4401);let seen=0;
  for(let n=0;n<40;n++){
    const input=n<25?K.right:0,aa=aiA(a,1),bb=aiB(b,1);
    assert.equal(aa,bb,`seeded decisions differ on frame ${n}`);
    assert.ok(aa>=0&&aa<=511);
    if(n<20)assert.equal(a.p[1].galeCharges,5,"boss must not spend all charges on spawn");
    step(a,input,aa);step(b,input,bb);
    assert.deepEqual(a.p.map(f=>[f.x,f.y,f.hp,f.state,f.galeCharges]),b.p.map(f=>[f.x,f.y,f.hp,f.state,f.galeCharges]));
    seen|=aa;
  }
  assert.ok(seen>=0);
});

test("Grandmaster has one brutal policy independent of health thresholds", () => {
  const normal = create(0, 9, false, 1), low = create(0, 9, false, 1);
  normal.phase = low.phase = "fight";
  normal.p[0].hp = low.p[0].hp = 100;
  low.p[1].hp = 12;
  const a = grandmaster(9321), b = grandmaster(9321);
  for (let frame = 0; frame < 360; frame++) {
    const human = frame % 97 < 30 ? K.right : frame % 97 < 47 ? K.shield : 0;
    normal.p[0].prev = low.p[0].prev = human;
    assert.equal(a(normal, 1), b(low, 1), `boss input changed with HP at frame ${frame}`);
  }
});

test("Grandmaster teleport vanish lasts 30 ticks and reappears deterministically", () => {
  const a = create(0, 9, true, 17), b = create(0, 9, true, 17);
  a.phase = b.phase = "fight";
  a.masterTeleportNext = b.masterTeleportNext = 1;
  let vanishTick = -1, vanishRoute = -1, reappearTick = -1;
  for (let frame = 0; frame < 120; frame++) {
    step(a, 0, 0); step(b, 0, 0);
    assert.deepEqual(a.p.map((f) => [f.x, f.y, f.hp, f.state]), b.p.map((f) => [f.x, f.y, f.hp, f.state]));
    assert.deepEqual(a.masterTeleport, b.masterTeleport);
    const vanish = a.events.find((event) => event.type === "masterVanish");
    if (vanish) { vanishTick = frame; vanishRoute = vanish.value ?? -1; }
    if (a.events.some((event) => event.type === "masterReappear")) { reappearTick = frame; break; }
  }
  assert.ok(vanishTick >= 0, "Karasu should vanish during the test");
  assert.ok(reappearTick - vanishTick >= 29 && reappearTick - vanishTick <= 30, "the reappearance delay is half a second");
  assert.ok(vanishRoute >= 0 && vanishRoute < 4, "route choice is one of the four authored destinations");
  assert.equal(a.p[1].state, "masterAppear");
  assert.ok(a.p[1].platform >= 0, "Karasu reappears on stage geometry");
  assert.ok(a.platforms.every((p) => p.owner === undefined || p.kind === "gale"), "teleports do not create boss-only platforms");
});

test("seeded Grandmaster teleports use all four destination types", () => {
  const routes = new Set<number>();
  for (let seed = 1; seed <= 48; seed++) {
    const g = create(0, 9, true, 17, 3, [0, 0], undefined, { ...create(0, 9, true, 17).ruleset, seed });
    g.phase = "fight"; g.masterTeleportNext = 1;
    for (let frame = 0; frame < 2; frame++) {
      step(g, 0, 0);
      const event = g.events.find((item) => item.type === "masterVanish");
      if (event) routes.add(event.value ?? -1);
    }
  }
  assert.deepEqual([...routes].sort(), [0, 1, 2, 3]);
});

test("Karasu guards a dash into forward air without spending Gale", () => {
  for (const seed of [1, 2, 9, 44]) {
    const g = create(0, 9, false, 0), ai = grandmaster(seed);
    g.phase = "fight";
    g.p[0].x = 140;
    g.p[1].x = 240;
    for (let t = 0; t < 32; t++) {
      const key = t === 0 ? K.dash : t === 7 ? K.jump : t === 12 ? K.attack : 0;
      step(g, K.right | key, ai(g, 1));
      if (t === 11) assert.equal(g.p[1].state, "shield");
    }
    assert.equal(g.p[1].stats.blocks, 1);
    assert.equal(g.p[1].galeCharges, 5);
  }
});

test("three linked attacks confirm one protected crescent and seal", () => {
  const g = create(0, 9, false, 0), ai = grandmaster(1);
  g.phase = "fight";
  const [player, boss] = g.p;
  player.x = 210;
  boss.x = 230;
  const pursuitHits: number[] = [];
  let seals = 0, rose = false, returned = false, outboundX = 0;
  for (let t = 0; t < 85; t++) {
    step(g, 0, ai(g, 1));
    if (g.events.some(e => e.type === "masterPursuit")) {
      pursuitHits.push(player.combo);
      assert.equal(boss.platform, -1);
      assert.ok(Math.abs(boss.vx) > 6);
      assert.equal(boss.invuln, 0);
    }
    if (boss.crescent) {
      assert.ok(player.combo >= 3);
      assert.ok(boss.invuln > 0);
      if (boss.y < boss.crescent.y - 20) rose = true;
      if (boss.t === 3) outboundX = boss.x;
      if (boss.t === 9) assert.ok(Math.abs(outboundX - boss.x) > 18, "return crosses the other side of the arc");
      if (!boss.left) {
        assert.equal(boss.x, boss.crescent.x);
        returned = true;
      }
    }
    for (const e of g.events) if (e.type === "masterComboFinish") {
      seals++;
      assert.equal(e.value, 4);
      // Jab, two neutral airs and Crescent previously dealt 7 + 10 + 10 + 14.
      assert.equal(100 - player.hp, 4 + 5 + 5 + 7);
      assert.equal(boss.stats.dealt, 21);
      assert.equal(g.report.roundDamage[1], 21);
      assert.equal(e.x, player.x);
      assert.equal(e.i, 1);
    }
  }
  assert.ok(rose && returned);
  assert.equal(seals, 1);
  assert.deepEqual(pursuitHits, [1, 2]);
  // The aerial chase can extend beyond the fourth-hit seal.
  assert.ok(g.report.bestCombo[1] >= 4);
});

test("Karasu anticipates longer dash approaches without accidentally activating Gale", () => {
  for (const distance of [130, 140, 160, 180]) {
    for (const seed of [1, 2, 9, 44]) {
      const g = create(0, 9, false, 0), ai = grandmaster(seed);
      g.phase = "fight";
      const [player, boss] = g.p;
      player.x = 240 - distance;
      boss.x = 240;
      const hp = boss.hp;
      let guarded = false;
      for (let t = 0; t < 42; t++) {
        const key = t === 0 ? K.dash : t === 7 ? K.jump : t === 18 ? K.attack : 0;
        step(g, K.right | key, ai(g, 1));
        guarded ||= boss.state === "shield";
      }
      assert.ok(guarded, `no guard at distance ${distance}, seed ${seed}`);
      assert.equal(boss.hp, hp);
      assert.equal(boss.galeCharges, 5);
    }
  }
});

test("Karasu opens neutral with a dash, short hop and airborne burst", () => {
  const g = create(0, 9, false, 0), ai = grandmaster(91);
  g.phase = "fight";
  const movement: string[] = [];
  for (let t = 0; t < 40; t++) {
    step(g, 0, ai(g, 1));
    for (const e of g.events) {
      if (e.i !== 1) continue;
      if (e.type === "jump") movement.push("jump");
      if (e.type === "dash") movement.push(g.p[1].platform < 0 ? "air" : "ground");
    }
  }
  assert.deepEqual(movement.slice(0, 3), ["ground", "jump", "air"]);
});

test("guard commitments are identical against an attack, a feint and an idle opponent", () => {
  function guards(seed: number, approach: string) {
    const g = create(0, 9, false, 0), ai = grandmaster(seed);
    g.phase = "fight";
    const [player, boss] = g.p;
    player.x = 140;
    boss.x = 240;
    const frames: number[] = [];
    // Isolate guard decisions from collision, hitstop and movement outcomes.
    for (let t = 0; t < 120; t++) {
      const dash = approach !== "idle" && t % 30 < 7;
      player.state = dash ? "dash" : approach === "attack" ? "attack" : "idle";
      player.move = player.state === "attack" ? "fair" : "";
      player.vx = dash ? 4.6 : 0;
      player.prev = dash ? K.right | K.dash : approach === "attack" ? K.attack : 0;
      if (ai(g, 1) & K.shield) frames.push(t);
    }
    return frames;
  }
  // With the same opening spacing, even a complete bluff draws the guard.
  for (const seed of [1, 91]) {
    const opening = (scenario: string) => guards(seed, scenario).filter(t => t < 22);
    assert.deepEqual(opening("attack"), opening("idle"));
    assert.deepEqual(opening("feint"), opening("idle"));
  }
  assert.equal(guards(1, "idle")[0], 10);
  assert.ok(!guards(91, "attack").some(t => t < 22));
  assert.deepEqual(guards(1, "feint"), guards(1, "idle"));
});
