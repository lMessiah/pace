import type { Game } from "../shared/api";
import { K } from "../shared/api";
import { moves } from "../shared/geometry";

export type DojoCategory = "Precision" | "Movement" | "Offense" | "Defense" | "Trials";
export type DojoChallenge = {
  id: string; name: string; category: DojoCategory; kind: "fixed" | "duel";
  objective: string; tip: string; target: number; fighter?: number;
  metric: "tip" | "hilt" | "middle" | "movement" | "jumps" | "dash" | "footwork" | "high" | "airWin" | "combo5" | "break" | "punish" | "winTime" | "block" | "tech" | "di" | "return" | "cleanWin" | "win" | "survivor" | "streakWin" | "noShield" | "clock" | "mountain" | "duel" | "grandmaster";
  maxFrames?: number;
};
export const dojoChallenges: DojoChallenge[] = [
  {id:"needle",name:"The Needle",category:"Precision",kind:"fixed",objective:"Land 10 consecutive sword tip hits as Rei. Any other blade contact resets the count.",tip:"Steer early in the air and touch with the outer quarter. Rei’s tip bonus peaks at the last pixel of the blade.",target:10,fighter:0,metric:"tip"},
  {id:"hammer",name:"The Hammer",category:"Precision",kind:"fixed",objective:"Land 10 consecutive hilt hits as Ren.",tip:"Dash to close the gap at full speed. Aim for the inner 35% of Ren’s blade.",target:10,fighter:2,metric:"hilt"},
  {id:"middle",name:"The Middle Way",category:"Precision",kind:"fixed",objective:"Land eight consecutive hits in the middle third of the blade.",tip:"Aim for 35–75% along the blade. Keep the opponent off the hilt and tip.",target:8,metric:"middle"},
  {id:"distance",name:"Perfect Distance",category:"Precision",kind:"duel",objective:"Win as Rei or Ren and land at least 60% of your hits in that fighter’s strong blade region.",tip:"Use the tip with Rei and the hilt with Ren. Count your contacts, not just your damage.",target:60,metric:"duel"},
  {id:"leaf",name:"Falling Leaf",category:"Movement",kind:"fixed",objective:"Complete one jump, fastfall, and platform drop in sequence.",tip:"Fastfall needs a fresh Down press after the apex. Drop through only from a raised platform.",target:3,metric:"movement"},
  {id:"swallow",name:"The Swallow",category:"Movement",kind:"fixed",objective:"Use Tsubame’s full three-jump route and land safely.",tip:"Keep one jump for the final correction. Tsubame cannot shield in the air, but can still tech.",target:3,fighter:5,metric:"jumps"},
  {id:"footwork",name:"Footwork",category:"Movement",kind:"fixed",objective:"Dash in and out of five attack ranges without being hit.",tip:"Cross the dummy with a dash, then reverse before its next sword reaches you.",target:5,metric:"footwork"},
  {id:"highground",name:"High Ground",category:"Movement",kind:"fixed",objective:"Land on three raised platforms within 45 seconds.",tip:"Use the lower side platforms to change your jump timing before taking the center route.",target:3,metric:"high",maxFrames:2700},
  {id:"lava",name:"The Floor Is Lava",category:"Movement",kind:"duel",objective:"Defeat the CPU while every damaging hit is made in the air.",tip:"Use grounded movement to approach, then make the sword connect before landing.",target:1,metric:"airWin"},
  {id:"string",name:"The String",category:"Offense",kind:"fixed",objective:"Land a true five-hit combo.",tip:"A combo counter only advances when the next hit catches the opponent before they act.",target:5,metric:"combo5"},
  {id:"anvil",name:"The Anvil",category:"Offense",kind:"fixed",objective:"Break the dummy’s shield with deliberate sword pressure.",tip:"Fresh attacks build pressure. Leave a gap to avoid giving the dummy a free release.",target:1,metric:"break"},
  {id:"punishment",name:"Punishment",category:"Offense",kind:"fixed",objective:"Hit the dummy during five attack recovery windows.",tip:"Watch for the blade to pass. Enter while the dummy is committed to recovery.",target:5,metric:"punish"},
  {id:"relentless",name:"Relentless",category:"Offense",kind:"duel",objective:"Win the duel in 75 seconds.",tip:"Take space after a hit. Keep your next swing inside its real range.",target:1,metric:"winTime",maxFrames:4500},
  {id:"wall",name:"The Wall",category:"Defense",kind:"fixed",objective:"Block five attacks from the sparring dummy.",tip:"Hold Shield before the blade arrives. Release between attacks to recover durability.",target:5,metric:"block"},
  {id:"secondchance",name:"Second Chance",category:"Defense",kind:"fixed",objective:"Tech five impacts with a fresh Shield press.",tip:"Press Shield just before impact. Holding it early does not count as a tech.",target:5,metric:"tech"},
  {id:"redirection",name:"Redirection",category:"Defense",kind:"fixed",objective:"Use DI to avoid five follow-up hits.",tip:"During hitstop, steer away from the attacker’s likely follow-up lane.",target:5,metric:"di"},
  {id:"escape",name:"Escape Artist",category:"Defense",kind:"fixed",objective:"Recover from disadvantage and return to the center marker five times.",tip:"DI toward open space, then use a jump or air dash to return safely.",target:5,metric:"return"},
  {id:"untouchable",name:"Untouchable",category:"Defense",kind:"duel",objective:"Win without taking damage.",tip:"Defend the range first. A clean whiff punish is safer than trading.",target:1,metric:"cleanWin"},
  {id:"survivor",name:"The Survivor",category:"Trials",kind:"duel",objective:"Win from 1 HP against a full-health CPU.",tip:"One clean opening ends the round. Guarding still costs durability.",target:1,metric:"survivor"},
  {id:"duelist",name:"The Duelist",category:"Trials",kind:"duel",objective:"Defeat all nine fighters consecutively. Your HP is restored between opponents.",tip:"Change your spacing for the opponent’s school. The sword rules stay shared.",target:9,metric:"streakWin"},
  {id:"broken",name:"Broken Guard",category:"Trials",kind:"duel",objective:"Defeat the CPU without shielding.",tip:"Use footwork and DI instead of guard. Avoid getting cornered.",target:1,metric:"noShield"},
  {id:"clock",name:"The Clock",category:"Trials",kind:"duel",objective:"Beat Toki before he runs out the clock or win on health. Unlock him in VS CPU.",tip:"Cut off his next perch. He has three jumps, but his hits deal 10% less damage.",target:1,metric:"clock"},
  {id:"mountain",name:"The Mountain",category:"Trials",kind:"duel",objective:"Defeat three CPU opponents with one shared health bar.",tip:"Avoid trades. Carrying damage forward makes every recovery matter.",target:3,metric:"mountain"},
  {id:"fairy",name:"The Fairy",category:"Trials",kind:"duel",objective:"Beat Fairy (125 HP).",tip:"Watch her wings. She can hover for 90 frames. Catch her descent after the float.",target:1,metric:"win"},
  {id:"hibiki",name:"Borrowed Time",category:"Trials",kind:"duel",objective:"Defeat Hibiki, the Keeper of Hours.",tip:"Bait the clock counter, then punish its recovery. All hits slow you, especially tilts.",target:1,metric:"win"},
  {id:"grandmaster",name:"The Grandmaster",category:"Trials",kind:"duel",objective:"Defeat Karasu Tengu in a best-of-three. Win the entire match without taking damage for a flawless mastery mark.",tip:"The blade, the wind, and the mountain. Show me what you know.",target:1,metric:"grandmaster"},
];
export type DojoRun = { count:number; best:number; prevHits:number; prevBlocks:number; prevTechs:number; prevBreaks:number; prevDamage:number; tipStreak:number; hiltStreak:number; midStreak:number; start:number; elapsed:number; done:boolean; failed:boolean; hits:number; strong:number; airHits:number; jumpEvents:number; routeStage:number; usedShield:boolean; landedSafe:boolean; lastDashDir:number; lastHitTick:number; diWaiting:number; prevDash:number; prevJumps:number; prevHigh:number; prevDrops:number; prevFast:number; prevAir:boolean; didJump:boolean; didFast:boolean; didDrop:boolean; };
export const dojoTrialsCleared = (medals: Record<string, { medal: number }>) => dojoChallenges.filter((c) => c.id !== "grandmaster").every((c) => (medals[c.id]?.medal ?? 0) > 0);
export function newDojoRun(g: Game): DojoRun {
  const p=g.p[0]; return {count:0,best:0,prevHits:p.stats.sword,prevBlocks:p.stats.blocks,prevTechs:p.stats.techs,prevBreaks:g.p[1].stats.breaks,prevDamage:p.stats.received,tipStreak:0,hiltStreak:0,midStreak:0,start:g.tick,elapsed:0,done:false,failed:false,hits:0,strong:0,airHits:0,jumpEvents:0,routeStage:0,usedShield:false,landedSafe:false,lastDashDir:0,lastHitTick:-999,diWaiting:0,prevDash:0,prevJumps:p.jumps,prevHigh:0,prevDrops:0,prevFast:0,prevAir:false,didJump:false,didFast:false,didDrop:false};
}
const delta=(a:number,b:number)=>Math.max(0,a-b);
export function observeDojo(g:Game, c:DojoChallenge, r:DojoRun, input:number, opponentBefore?:{state:string;t:number;move:string}) {
  if(r.done||r.failed)return r;
  r.elapsed++;
  const p=g.p[0], d=g.p[1], hits=delta(p.stats.sword,r.prevHits), blocks=delta(p.stats.blocks,r.prevBlocks), techs=delta(p.stats.techs,r.prevTechs), breaks=delta(d.stats.breaks,r.prevBreaks);
  const events=g.events.filter(e=>e.i===0), dash=events.filter(e=>e.type==="dash").length, jumps=events.filter(e=>e.type==="jump").length, drops=events.filter(e=>e.type==="drop").length, fast=events.filter(e=>e.type==="fast").length;
  r.jumpEvents+=jumps+Math.max(0,r.prevJumps-p.jumps);
  r.prevJumps=p.jumps;
  if(events.some(e=>e.type==="land")&&p.state!=="hit")r.landedSafe=true;
  if(c.metric==="footwork"&&p.stats.received>r.prevDamage)r.failed=true;
  if(input&K.shield) r.usedShield=true;
  r.hits+=hits;
  if(hits){r.lastHitTick=g.tick; const u=p.zone; if(u>=.75){r.tipStreak++;r.hiltStreak=0;r.midStreak=0;}else if(u<=.35){r.hiltStreak++;r.tipStreak=0;r.midStreak=0;}else{r.midStreak++;r.tipStreak=0;r.hiltStreak=0;}if(p.platform<0)r.airHits+=hits;if(p.id===0&&u>=.75||p.id===2&&u<=.35)r.strong+=hits;}
  if(g.tick-r.lastHitTick>36&&c.metric.startsWith("combo"))r.best=Math.max(r.best,d.combo);
  switch(c.metric){
    case"tip":r.count=r.tipStreak;break; case"hilt":r.count=r.hiltStreak;break;case"middle":r.count=r.midStreak;break;
    case"movement":if(events.some(e=>e.type==="jump"))r.routeStage=Math.max(r.routeStage,1);if(fast&&r.routeStage>=1)r.routeStage=Math.max(r.routeStage,2);if(drops&&r.routeStage>=2)r.routeStage=3;r.count=r.routeStage;break;
    case"jumps":r.count=Math.max(r.count,r.jumpEvents);break;case"dash":r.count+=dash;break;
    case"footwork":if(dash&&Math.abs(p.x-d.x)<80&&p.face!==r.lastDashDir){r.lastDashDir=p.face;r.count++;}break;
    case"high":if(events.some(e=>e.type==="land")&&p.platform>0&&g.platforms[p.platform]?.y<190)r.count++;break;
    case"combo5":r.count=Math.max(r.count,d.combo);break;
    case"break":r.count+=breaks;break;case"block":r.count+=blocks;break;case"tech":r.count+=techs;break;
    case"punish":if(hits&&opponentBefore?.state==="attack"){const m=moves[opponentBefore.move];if(m&&opponentBefore.t>=m.startup+m.active&&opponentBefore.t<m.startup+m.active+m.recovery)r.count++;}break;
    case"di":if(p.stats.received>r.prevDamage){if(r.diWaiting)r.diWaiting=0;else if(input&(K.left|K.right|K.up|K.down))r.diWaiting=18;}else if(r.diWaiting>0&&--r.diWaiting===0)r.count++;break;
    case"return":if(p.stats.received>r.prevDamage)r.prevAir=true;if(r.prevAir&&Math.abs(p.x-240)<24&&p.state!=="hit"){r.count++;r.prevAir=false;}break;
    case"duel":if(g.phase==="over"&&g.winner===0&&[0,2].includes(p.id)&&r.hits>0&&r.strong/r.hits*100>=c.target)r.count=c.target;break;
    case"airWin":if(g.phase==="over"&&g.winner===0&&r.hits>0&&r.airHits===r.hits)r.count=c.target;break;
    case"winTime":if(g.phase==="over"&&g.winner===0&&g.tick-r.start<=(c.maxFrames??1e9))r.count=c.target;break;
    case"cleanWin":if(g.phase==="over"&&g.winner===0&&p.stats.received===0)r.count=c.target;break;
    case"win":case"survivor":case"clock":if(g.phase==="over"&&g.winner===0)r.count=c.target;break;
    case"noShield":if(g.phase==="over"&&g.winner===0&&!r.usedShield)r.count=c.target;break;
    case"streakWin":case"mountain":if(g.phase==="over"&&g.winner===0){r.count++;if(r.count>=c.target)r.done=true;}break;
  }
  r.best=Math.max(r.best,r.count); r.prevHits=p.stats.sword;r.prevBlocks=p.stats.blocks;r.prevTechs=p.stats.techs;r.prevBreaks=d.stats.breaks;r.prevDamage=p.stats.received;
  if(c.kind==="fixed"&&c.maxFrames&&g.tick-r.start>c.maxFrames)r.failed=true;
  if(c.metric==="jumps" ? r.count>=c.target&&r.landedSafe : r.count>=c.target)r.done=true;
  return r;
}
