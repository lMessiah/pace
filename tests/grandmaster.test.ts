import { inputMask } from "../shared/input";
import test from "node:test";
import assert from "node:assert/strict";
import { create, step, normalizeRules, presetRules } from "../shared/sim";
import { K } from "../shared/api";
import { zenCourtyardStage } from "../shared/stage";
import { bot, grandmaster } from "../shared/cpu";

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
  assert.ok([0, 2, 3].includes(vanishRoute));
  assert.equal(a.p[1].state, "masterAppear");
  assert.ok(a.p[1].platform >= 0, "Karasu reappears on stage geometry");
  assert.ok(a.platforms.every((p) => p.owner === undefined || p.kind === "gale"), "teleports do not create boss-only platforms");
});

test("boss and playable teleports share 60/30/10 odds and track the rival at reappearance", () => {
  const counts = { far: 0, behind: 0, origin: 0 };
  for (let seed = 1; seed <= 2000; seed++) {
    let bossRoute: number | undefined;
    for (const boss of [true, false]) {
      const g = create(boss ? 0 : 9, boss ? 9 : 0, false, 0, 3, [0,0], undefined,
        normalizeRules({seed, cheats:boss ? undefined : {special:true}}));
      g.phase = "fight";
      g.masterTeleportNext = 1;
      const master = g.p[boss ? 1 : 0], rival = g.p[boss ? 0 : 1];
      master.x = 215;
      rival.x = 300;
      step(g, boss ? 0 : K.attack | K.shield, 0);
      const teleport = g.masterTeleport!;
      if (boss) bossRoute = teleport.route;
      else assert.equal(teleport.route, bossRoute);
      teleport.timer = 1;
      rival.x = 240;
      rival.face = seed % 2 ? 1 : -1;
      step(g, 0, 0);
      if (Math.abs(master.x - rival.x) >= 90) counts.far++;
      else if (master.x === rival.x - rival.face * 58) counts.behind++;
      else {
        assert.equal(master.x, 215);
        counts.origin++;
      }
    }
  }
  for (const [actual, expected] of [[counts.far,.6],[counts.behind,.3],[counts.origin,.1]])
    assert.ok(Math.abs(actual / 4000 - expected) < .035, JSON.stringify(counts));
});

test("Challenge CPU triggers teleport and avoids a blocked rear landing", () => {
  const g = create(0,9,false,0,3,[0,0],undefined,normalizeRules({cheats:{special:true}}));
  g.phase = "fight";
  g.masterTeleportNext = 0;
  step(g,0,grandmaster(1)(g,1));
  assert.ok(g.masterTeleport);
  g.masterTeleport.route = 2;
  g.p[0].x = 30;
  g.p[0].face = 1;
  for (let t=0;t<30;t++) step(g,0,0);
  assert.ok(g.p[1].x >= 120);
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

for (const taps of [0,1,2,3,5]) test(`Master seal accepts ${taps} taps and caps at three`, () => {
  const g = create(0,9,false,0,3,[0,0],undefined,normalizeRules({cheats:{special:true}}));
  g.phase = "fight";
  const [player,boss] = g.p, ai = grandmaster(1);
  player.x = 210;
  boss.x = 230;
  const delay = taps === 2 ? 20 : 0; // React after the initial arc has ended.
  let age = -1, seals = 0, away = false;
  const heights:number[] = [];
  for (let t=0;t<190;t++) {
    const input = age < 0 ? ai(g,1) : age >= delay && age < delay + taps*4 && age%4 === 0 ? K.attack : 0;
    step(g,age < 0 ? 0 : K.right,input);
    if (age >= 0) age++;
    if (g.events.some(e=>e.type==="masterComboFinish")) { age=0; seals++; }
    if (age>=0 && g.events.some(e=>e.type==="sweet" || e.type==="hit")) heights.push(player.y);
    if (g.masterTeleport && g.stop) assert.equal(player.vx,0);
    if (g.events.some(e=>e.type==="masterReappear")) away = Math.abs(boss.x-player.x)>80;
  }
  assert.equal(seals,1);
  assert.equal(heights.length,1+Math.min(taps,3),JSON.stringify(heights));
  assert.ok(heights.every((y,i)=>!i || y<heights[i-1]));
  assert.equal(away,taps>=3);
  assert.ok(!boss.crescent && !boss.invuln && !g.masterTeleport);
});

test("Challenge teleport requires a fresh attack with shield on either side",()=>{
  for (const i of [0,1]) {
    const g=create(i?0:9,i?9:0,false,2,3,[0,0],undefined,normalizeRules({cheats:{special:true}}));
    g.phase="fight";
    const press=(key:number)=>step(g,i?0:key,i?key:0);
    for(let n=0;n<400;n++) press(0);
    assert.equal(g.masterTeleportSequence,0);
    if(i) press(K.shield);
    for(let n=0;n<50;n++) press(K.attack|K.shield);
    assert.equal(g.masterTeleportSequence,1);
    assert.ok(g.p[i].platform>=0);
  }
});

test("remapped teleport works on both sides, grounded and airborne, in either key order", () => {
  for (const [shield, attack] of [["Comma","Period"], ["KeyJ","KeyL"], ["ShiftLeft","KeyX"], ["ControlLeft","Space"]]) {
    const bindings = ["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","KeyZ",attack,shield];
    const guard = inputMask(shield, bindings), cut = inputMask(attack, bindings);
    for (const seat of [0,1]) for (const air of [false,true]) for (const first of [0,guard,cut]) {
      const g = create(seat ? 0 : 9, seat ? 9 : 0, false, 0, 3, [0,0], undefined, normalizeRules({cheats:{special:true}}));
      g.phase = "fight";
      const boss = g.p[seat];
      const press = (key:number) => step(g, seat ? 0 : key, seat ? key : 0);
      if (air) for (let t=0;t<8;t++) press(K.jump);
      press(first);
      assert.equal(boss.platform < 0, air);
      assert.equal(g.masterTeleportSequence, 0);
      press(guard | cut);
      assert.equal(boss.state, "masterVanish", JSON.stringify({shield,attack,seat,air,first}));
      for (let t=0;t<45;t++) press(guard | cut);
      assert.equal(g.masterTeleportSequence, 1);
      assert.equal(g.masterTeleport, null);
      assert.ok(Number.isFinite(boss.x + boss.y));
    }
  }
});

test("boss and playable Karasu can use Gale repeatedly without spending charges", () => {
  for (const boss of [true, false]) {
    const g = boss ? create(0, 9) : create(9, 0, false, 0, 3, [0,0], undefined, normalizeRules({cheats:{special:true}}));
    g.phase = "fight";
    g.masterTeleportNext = 1000;
    const karasu = g.p[boss ? 1 : 0];
    const press = (key: number) => step(g, boss ? 0 : key, boss ? key : 0);
    for (let i = 0; i < 12; i++) {
      g.p[0].x = 100;
      g.p[1].x = 380;
      if (i === 10) karasu.galeCharges = 0; // Older match snapshot
      const before = karasu.galeCharges;
      press(K.dash | K.shield);
      assert.equal(karasu.move, "gale");
      assert.equal(karasu.galeCharges, before);
      assert.ok(!g.events.some(e => e.type === "galeSpend"));
      for (let t = 0; t < 35; t++) press(0);
    }
  }
});

test("Karasu can return to an expired Gale platform on either side", () => {
  for (const owner of [0, 1]) {
    const g = create(owner ? 7 : 9, owner ? 9 : 7, false, 0);
    g.phase = "fight";
    const boss = g.p[owner];
    const surface = { owner, x: 180, y: 100, w: 44 };
    g.galePlatforms.push(surface);
    Object.assign(boss, { x: 200, y: 100, platform: g.platforms.length, state: "idle" });
    g.platforms.push({ ...surface, kind: "gale" });
    g.masterTeleportNext = 1;
    step(g, 0, 0);
    assert.ok(g.masterTeleport);
    g.masterTeleport.route = 3;
    assert.equal(g.galePlatforms.length, 0);
    for (let t = 0; t < 30; t++) step(g, 0, 0);
    assert.equal(boss.platform, -1);
    assert.ok(Number.isFinite(boss.y));
    for (let t = 0; t < 60; t++) step(g, 0, 0);
    assert.ok(boss.platform >= 0);
  }
});

test("Karasu commits to a full jump when chasing a high opponent", () => {
  const g = create(0, 9, false, 0), ai = grandmaster(91);
  g.phase = "fight";
  const [player, boss] = g.p;
  Object.assign(player, { x: 210, y: 110, platform: -1, state: "fall" });
  Object.assign(boss, { x: 250, y: g.platforms[0].y, platform: 0, state: "idle" });
  for (let t = 0; t < 25; t++) {
    player.y = 110;
    player.vy = 0;
    step(g, 0, ai(g, 1));
    if (g.events.some(e => e.i === 1 && e.type === "jump")) {
      assert.equal(boss.short, false);
      assert.ok(boss.vy < -5);
      return;
    }
  }
  assert.fail("Karasu never launched");
});

test("Karasu uses grounded Fudō on either seat and in the Grandmaster arena", () => {
  for (const seat of [0,1]) for (const playable of [false,true]) {
    const rules = normalizeRules({cheats:playable ? {special:true} : undefined});
    const g = create(seat ? 3 : 9,seat ? 9 : 3,false,playable ? 1 : zenCourtyardStage,3,[0,0],undefined,rules);
    g.phase = "fight";
    g.p[1].x = g.p[0].x + 18;
    const boss = g.p[seat];
    for(let n=0;n<12 && !g.stop;n++) step(g,seat ? K.attack : K.down,seat ? K.down : K.attack);
    assert.ok(g.stop);
    assert.equal(boss.state,"crouch");
    assert.equal(boss.hp,97);
    assert.equal(boss.left,0);
  }
});

test("Aki and Karasu buffer a punish during Fudō hitstop", () => {
  for (const id of [1,9]) {
    const g = create(3,id,true,1), cpu = id === 9 ? grandmaster(2) : bot(3,2);
    const f = g.p[1];
    f.x = g.p[0].x + 20;
    if (id === 1) Object.assign(g.p[0], {platform:-1, state:"fall", y:193, vy:-.6});
    for(let t=0;t<24 && !g.stop;t++) {
      step(g,t===12 ? K.attack : 0,cpu(g,1));
    }
    assert.ok(g.stop);
    assert.equal(f.state,"crouch");
    while (g.stop) step(g,0,cpu(g,1));
    step(g,0,cpu(g,1));
    assert.equal(f.move,id === 1 ? "up" : "jab");
  }
});
