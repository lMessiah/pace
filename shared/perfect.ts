import { K, type Game } from "./api";
import { bot } from "./cpu";
import { fighterStats, step } from "./sim";

const {attack:A, jump:J, dash:D, up:U, shield:S} = K;
// Walk or drift between hits. Delay the next swing by a few unfrozen
// frames when possible, but take a tighter link if waiting loses it.
function followUp(g:Game, i:number, toward:number, gap:number):number {
  const f=g.p[i], o=g.p[1-i];
  const drift=gap>28 ? toward : 0;
  const wait=Math.max(0, 5+(f.id+o.combo*3)%5-o.t);
  if(f.attack || f.jump || (f.prev&A) || (f.state==="attack" && !f.connected)) return drift;
  const preferred=o.combo%3===1?"up":o.combo%3===2?"uair":"nair";
  const attacks=[A,A|U,A|toward,A|K.down,J|A,J|A|U];
  for(const delay of wait ? [wait,0] : [0]){
    let best=-Infinity, input=0;
    for(const strike of attacks){
      const sim=structuredClone(g), me=sim.p[i], rival=sim.p[1-i];
      for(let t=0;t<Math.min(o.left,delay+17);t++){
        const key=K.dashKeyOnly | (t===delay ? strike : drift);
        step(sim,i?rival.prev:key,i?key:rival.prev);
        // The engine increments combo only when contact precedes recovery.
        if(rival.combo>o.combo && rival.hp<o.hp){
          const score=(me.move===preferred?30:0)+(o.hp-rival.hp)-t;
          if(score>best){best=score;input=strike;}
          break;
        }
        if(rival.state!=="hit" || rival.hp<o.hp) break;
      }
    }
    if(input) return delay ? drift : input;
  }
  return drift;
}

export function perfectCPU() {
  const approach = bot(3, 181, 1);
  return (g:Game, i:number):number => {
    const f=g.p[i], o=g.p[1-i], dx=o.x-f.x, gap=Math.abs(dx);
    const toward=dx<0?K.left:K.right, away=3-toward;
    const base=approach(g,i);
    if(g.phase!=="fight") return 0;
    if(f.state==="hit" || f.broken) return (base & ~D) | K.dashKeyOnly;
    if(g.stop) return 0;
    if(o.state==="hit") return K.dashKeyOnly | followUp(g,i,toward,gap);
    // Prevent both explicit and double-tap cancels, including on the
    // contact frame before the hit is confirmed.
    if(f.state==="attack") return K.dashKeyOnly | (base & (K.left|K.right));
    const fast=fighterStats(f.id).groundDash>1;
    const pressure=o.state==="attack" || o.state==="dash";
    if(gap>185 || Math.abs(f.y-o.y)>135) return base;
    const choices=[0,S,A,A|U,A|toward,A|K.down,J|A,J|A|U,D|toward,D|away,toward,away,base];
    // Hold remote input as in rollback. Never edit an enqueued frame.
    let best=-Infinity, action=0;
    const preferred=o.combo%3===1?"up":o.combo%3===2?"uair":"nair";
    for(const first of new Set(choices)){
      const sim=structuredClone(g), me=sim.p[i], rival=sim.p[1-i];
      let value=0;
      for(let t=0;t<15;t++){
        let key=t===0?first:first & (K.left|K.right|S);
        if(t && first&D && me.state==="dash" && me.t>=2 && first&toward)
          key=A|(me.y-rival.y>18?U:0);
        step(sim,i?rival.prev:key,i?key:rival.prev);
        if(me.hp<f.hp || rival.hp<o.hp){
          value=(o.hp-rival.hp)*5-(f.hp-me.hp)*18;
          if(me.hp===f.hp) value+=100-4*t+(me.move===preferred?32:0);
          break;
        }
        if(me.guard>f.guard){value=65-t;break;}
        if(rival.guard>o.guard){value=fast?6:2;break;}
      }
      if(value>best){best=value;action=first;}
    }
    if(best!==0) return action;
    if(f.state==="shield" && f.guard) return S;
    const spacing=fast?82:68;
    if(!pressure && gap>spacing-20 && gap<spacing+26 && (g.clock+f.id*7)%(38+f.id)<12 &&
       f.platform>=0 && (f.x-480)*dx<0) return away;
    return base;
  };
}
