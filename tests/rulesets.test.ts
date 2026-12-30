import test from "node:test";
import assert from "node:assert/strict";
import { K } from "../shared/api";
import { create, presetRules, normalizeRules, step, roster } from "../shared/sim";

test("all named rulesets apply their gameplay defaults to the shared simulation",()=>{
  const expected:[string,number,number,boolean,boolean][]=[
    ["standard",100,5400,true,true], ["one-cut",1,5400,true,true],
    ["blitz",100,1800,true,true], ["endurance",300,10800,true,true],
    ["iron-duel",100,5400,false,true], ["mirror",100,5400,true,true],
    ["king-of-the-hill",100,0,true,true], ["classic",100,5400,true,false],
    ["random-duel",100,5400,true,true],
    ["challenge-master",100,5400,true,true],
  ];
  for(const [id,hp,timer,shield,airDash] of expected){
    const r=presetRules(id as Parameters<typeof presetRules>[0]);
    const g=create(0,1,false,0,r.bestOf,[0,1],undefined,r);
    assert.equal(g.ruleset.preset,id);
    assert.equal(g.p[0].hp,hp);
    assert.equal(g.timer,timer);
    assert.equal(g.ruleset.shield,shield);
    assert.equal(g.ruleset.airDashing,airDash);
  }
  const mirror=create(4,1,false,0,3,[0,1],undefined,presetRules("mirror"));
  assert.equal(mirror.p[0].id,4); assert.equal(mirror.p[1].id,4);
  const classic=create(0,1,true,0,3,[0,0],undefined,presetRules("classic"));
  step(classic,K.jump|K.left,0); assert.equal(classic.p[0].jumps,0);
  const noShield=create(0,1,true,0,3,[0,0],undefined,presetRules("iron-duel"));
  step(noShield,K.shield,0); assert.notEqual(noShield.p[0].state,"shield");
});

test("random duel is deterministic and randomizes fighters, costumes, and stage from the match seed",()=>{
  const r=presetRules("random-duel",771);
  const a=create(0,1,false,0,3,[0,0],undefined,r), b=create(8,3,false,4,3,[3,2],undefined,r);
  assert.deepEqual([a.p.map(f=>f.id),a.costumes,a.stage],[b.p.map(f=>f.id),b.costumes,b.stage]);
  assert.ok(a.p.every(f=>f.id>=0&&f.id<roster.length));
  assert.ok(a.costumes.every(c=>c>=0&&c<4));
});

test("custom rules are bounded and equal timeout enters hit-confirmed sudden death",()=>{
  const r=normalizeRules({preset:"custom",hp:[-10,2000],timer:999999,bestOf:1,damage:12,knockback:.5,seed:4});
  assert.deepEqual(r.hp,[1,999]); assert.equal(r.timer,21600); assert.equal(r.bestOf,1); assert.equal(r.damage,3);
  const g=create(0,1,false,0,1,[0,0],undefined,{...r,timer:1,hp:[100,100]});
  g.phase="fight"; step(g,0,0);
  assert.equal(g.suddenDeath,true); assert.equal(g.phase,"fight");
  g.p[0].x=200;g.p[1].x=220;g.p[0].face=1;g.p[1].face=-1;
  for(let n=0;n<12&&g.phase==="fight";n++)step(g,n===0?K.attack:0,0);
  assert.equal(g.phase,"end"); assert.equal(g.winner,0);
});

test("King of the Hill ignores knockout rounds and awards only uncontested center time",()=>{
  const g=create(0,1,false,0,3,[0,0],undefined,presetRules("king-of-the-hill"));
  g.phase="fight";g.p[0].x=240;g.p[1].x=350;g.p[0].hp=0;
  step(g,0,0);
  assert.equal(g.phase,"fight");assert.equal(g.p[0].hp,100);assert.equal(g.p[1].hp,100);
  g.p[0].x=240;g.p[1].x=300;
  step(g,0,0);assert.equal(g.hillPoints[0],1);
  g.p[1].x=240;step(g,0,0);assert.equal(g.hillPoints[0],1);assert.equal(g.hillPoints[1],0);
  g.hillPoints[0]=1799;g.p[1].x=300;step(g,0,0);
  assert.equal(g.phase,"end");assert.equal(g.winner,0);assert.equal(g.wins[0],1);
});

test("best of five carries the selected format through three round wins", () => {
  const g = create(0, 1, false, 1, 5);
  for (let win = 1; win <= 3; win++) {
    g.phase = "fight";
    g.p[1].hp = 0;
    step(g, 0, 0);
    for (let n = 0; n < 300 && String(g.phase) === "end"; n++) step(g, 0, 0);
    assert.deepEqual(g.wins, [win, 0]);
    assert.equal(g.phase, win === 3 ? "over" : "intro");
  }
});

test("random stage rotates between rounds without changing selected fighters", () => {
  const rules = {...presetRules("standard", 42), randomStage:true};
  const g = create(6, 3, false, 0, 3, [0,1], undefined, rules);
  const peer = structuredClone(g);
  for (let round = 0; round < 40; round++) {
    const last = g.stage;
    for (const match of [g, peer]) {
      match.phase = "end";
      match.wait = 1;
      step(match, 0, 0);
    }
    assert.notEqual(g.stage, last);
    assert.equal(g.stage, peer.stage);
    assert.deepEqual(g.p.map(f => f.id), [6, 3]);
  }
});
