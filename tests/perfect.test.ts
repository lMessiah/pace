import test from "node:test";
import assert from "node:assert/strict";
import { create, step } from "../shared/sim";
import { perfectCPU } from "../shared/perfect";
import { K } from "../shared/api";

for(const seat of [0,1]) test("Perfect CPU defends seat "+seat+" without changing the live snapshot",()=>{
  const game=create(0,0);
  while(game.phase==="intro") step(game,0,0);
  game.p[0].x=460;
  game.p[1].x=490;
  step(game,seat?K.attack:0,seat?0:K.attack);
  const before=structuredClone(game);
  const input=perfectCPU()(game,seat);
  assert.deepEqual(game,before);
  assert.equal(input,K.shield);
});

test("links survive buffered shield without attack or pursuit dashes",()=>{
  const game=create(0,2,false,0,1), pilot=perfectCPU();
  while(game.phase==="intro") step(game,0,0);
  game.p[0].x=460;
  game.p[1].x=490;
  let links=0;
  for(let t=0;t<80;t++){
    const [f,o]=game.p;
    const key=t===0 ? K.attack|K.up : pilot(game,0);
    const locked=f.state==="attack" || o.state==="hit";
    if(locked){
      assert.equal(key&K.dash,0);
      if(key&(K.left|K.right)) assert.ok(key&K.dashKeyOnly);
    }
    const combo=o.combo;
    step(game,key,o.state==="hit"?K.shield:0);
    if(locked) assert.notEqual(f.state,"dash");
    if(o.combo>1 && o.combo>combo) links++;
  }
  assert.ok(links>=2);
});
