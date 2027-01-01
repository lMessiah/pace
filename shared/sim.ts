import { K, standardRules, type Fighter, type Game, type MatchReport, type MatchRules, type RulesetId } from "./api";
import { crescentPosition, contact, hurt, moves, pose, round, shieldRadius, galeShoulder, galeShoulderRadius, sweep } from "./geometry";
import { boatStage, bounds, canDropThrough, platforms, stageWidth, stages } from "./stage";
export {
  moves,
  hurt,
  pose,
  bladeRadius,
  bladeLength,
  shieldRadius,
  sweep,
  contact,
} from "./geometry";

export type SchoolId = "blade" | "wind" | "mountain";
export type FighterEffectKind =
  | "bladeTip" | "bladeHilt" | "shieldstunInflicted" | "groundDash"
  | "extraAirJump" | "groundShieldDrain" | "airDrift" | "airAcceleration" | "groundAcceleration"
  | "directionalInfluence" | "tiltRecovery" | "shieldstunReceived"
  | "jumpHeight" | "crouchCancel" | "shieldDurability" | "galeForce" | "fragileGuard";
export type FighterEffect = { kind: FighterEffectKind; amount: number };
export type FighterDefinition = {
  name: string;
  title: string;
  school: SchoolId;
  strength: FighterEffect;
  weakness: FighterEffect;
};

export const schools = {
  blade: { name: "School of the Blade", symbol: "sword", accent: "#bd665f", theme: "Precision · spacing · pressure" },
  wind: { name: "School of the Wind", symbol: "swallow", accent: "#75c8b7", theme: "Mobility · positioning · freedom" },
  mountain: { name: "School of the Mountain", symbol: "stone", accent: "#d2ab5d", theme: "Defense · survival · composure" },
} as const;
export const schoolPassives = {
  blade: { id: "firstBlood", name: "First Blood", multiplier: 1.10, description: "+10% damage on the first hit of each combo", detail: "Only unshielded damage is boosted. The bonus does not change hitstun, shield damage or knockback." },
  wind: { id: "tailwind", name: "Tailwind", groundSpeed: 1.06, airSpeed: 1.06, groundDash: 1.06, airDash: 1.06, acceleration: 1.06, turnaround: 1.06, description: "+6% movement speed and responsiveness", detail: "+6% ground and air speed, both dash speeds, acceleration and turnaround. Gravity and jumps are unchanged." },
  mountain: { id: "immovable", name: "Immovable", shieldPushback: 0.10, description: "−90% shield pushback for both fighters", detail: "When a Mountain fighter blocks, both the defender and attacker receive 90% less shield pushback." },
} as const;
export const kazeGaleForce = {
  charges: 5, startup: 2, activeFirst: 3, activeLast: 12, armorFirst: 3, armorLast: 12,
  damage: 3, angle: 90, knockback: 5.4, hitstun: 27,
  shieldDamage: moves.jab.damage * 1.8, shieldstun: 1.15, hitstop: 4,
  whiffRecovery: 12, shieldAdvantage: 16, shieldInputWindow: 7, shoulderStart: 5, shoulderEnd: 16,
  aerialWhirlwindFrames: 12, plantLag: 14, shieldstunReceived: 1.30,
} as const;

// Persistent fighter IDs 0–6 intentionally retain their old identity for
// account history and online room snapshots. New fighters append at 7 and 8.
export const fighterConfig: FighterDefinition[] = [
  { name: "Rei", title: "The Tip", school: "blade", strength: { kind: "bladeTip", amount: 0.2 }, weakness: { kind: "airAcceleration", amount: 0.2 } },
  { name: "Aki", title: "The Sentinel", school: "mountain", strength: { kind: "crouchCancel", amount: 0.5 }, weakness: { kind: "shieldstunInflicted", amount: 0.15 } },
  { name: "Ren", title: "The Hilt", school: "blade", strength: { kind: "bladeHilt", amount: 0.2 }, weakness: { kind: "groundAcceleration", amount: 0.2 } },
  { name: "Kaede", title: "The Assault", school: "blade", strength: { kind: "shieldstunInflicted", amount: 0.45 }, weakness: { kind: "groundDash", amount: 0.15 } },
  { name: "Nami", title: "The Current", school: "wind", strength: { kind: "airDrift", amount: 0.2 }, weakness: { kind: "shieldstunReceived", amount: 0.2 } },
  { name: "Tsubame", title: "The Swallow", school: "wind", strength: { kind: "extraAirJump", amount: 1 }, weakness: { kind: "groundShieldDrain", amount: 1 } },
  { name: "Daigo", title: "The Anchor", school: "mountain", strength: { kind: "directionalInfluence", amount: .5 }, weakness: { kind: "tiltRecovery", amount: 0.1 } },
  { name: "Kaze", title: "The Gale", school: "wind", strength: { kind: "galeForce", amount: 0 }, weakness: { kind: "fragileGuard", amount: 0.2 } },
  { name: "Iwa", title: "The Boulder", school: "mountain", strength: { kind: "shieldstunReceived", amount: 0.4 }, weakness: { kind: "jumpHeight", amount: 0.15 } },
];
// Karasu is a boss identity, never part of the standard playable roster.
// Its effective values are composed once from the existing configuration so
// inherited school and fighter effects cannot be accidentally stacked twice.
export const karasuId = 9;

const effectFactor = (id: number, kind: FighterEffectKind) => {
  const fighter = fighterConfig[id];
  if (!fighter) return 1;
  if (fighter.weakness.kind === "fragileGuard") {
    if (kind === "shieldDurability") return 1 - fighter.weakness.amount;
    if (kind === "shieldstunReceived") return kazeGaleForce.shieldstunReceived;
  }
  if (fighter.strength.kind === kind) return 1 + fighter.strength.amount;
  if (fighter.weakness.kind === kind) return 1 - fighter.weakness.amount;
  return 1;
};
export const roster = fighterConfig.map((fighter, id) => ({
  ...fighter,
  id,
  passive: schoolPassives[fighter.school],
  blade: fighter.strength.kind === "bladeTip" ? "Tip" : fighter.strength.kind === "bladeHilt" ? "Hilt" : "Even",
  gimmick: fighter.title.replace("The ", ""),
  ground: schoolPassives[fighter.school].id === "tailwind" ? schoolPassives.wind.groundSpeed : 1,
  groundDash: effectFactor(id, "groundDash") * (schoolPassives[fighter.school].id === "tailwind" ? schoolPassives.wind.groundDash : 1),
  airDash: schoolPassives[fighter.school].id === "tailwind" ? schoolPassives.wind.airDash : 1,
  groundAcceleration: effectFactor(id, "groundAcceleration") * (schoolPassives[fighter.school].id === "tailwind" ? schoolPassives.wind.acceleration : 1),
  turnaround: schoolPassives[fighter.school].id === "tailwind" ? schoolPassives.wind.turnaround : 1,
  power: 1,
  jumps: 1 + (fighter.strength.kind === "extraAirJump" ? fighter.strength.amount : 0),
  airShield: true,
  airDrift: effectFactor(id, "airDrift") * (schoolPassives[fighter.school].id === "tailwind" ? schoolPassives.wind.airSpeed : 1),
  airAcceleration: effectFactor(id, "airAcceleration") * (schoolPassives[fighter.school].id === "tailwind" ? schoolPassives.wind.acceleration : 1),
  di: fighter.strength.kind === "directionalInfluence" ? fighter.strength.amount : 0.35,
  outgoingKnockback: 1,
  shieldstunInflicted: effectFactor(id, "shieldstunInflicted"),
  shieldstunReceived: fighter.weakness.kind === "fragileGuard" ? kazeGaleForce.shieldstunReceived : 1 - (fighter.strength.kind === "shieldstunReceived" ? fighter.strength.amount : 0) + (fighter.weakness.kind === "shieldstunReceived" ? fighter.weakness.amount : 0),
  shieldMax: 100 * effectFactor(id, "shieldDurability"),
  firstBlood: schoolPassives[fighter.school].id === "firstBlood",
  mountain: schoolPassives[fighter.school].id === "immovable",
  jumpHeight: fighter.weakness.kind === "jumpHeight" ? 1 - fighter.weakness.amount : 1,
  shieldDrift: 0,
  shieldCost: 1,
  mult: [1, 1, 1],
  reach: 34,
}));
const karasu = {
  ...roster[0], id: karasuId, name: "Karasu", title: "Master of the Three Schools",
  school: "blade" as const, strength: { kind: "mastery" as FighterEffectKind, amount: 1 },
  weakness: { kind: "none" as FighterEffectKind, amount: 0 }, passive: schoolPassives.blade,
  blade: "Even", gimmick: "Grandmaster", power: 1,
  ground: schoolPassives.wind.groundSpeed,
  groundDash: schoolPassives.wind.groundDash, airDash: schoolPassives.wind.airDash,
  groundAcceleration: schoolPassives.wind.acceleration, turnaround: schoolPassives.wind.turnaround,
  jumps: 2, airShield: true, airDrift: schoolPassives.wind.airSpeed * 1.2,
  airAcceleration: schoolPassives.wind.acceleration, di: roster[6].di,
  outgoingKnockback: 1, shieldstunInflicted: 1.2,
  shieldstunReceived: 0.6, shieldMax: 130,
  firstBlood: true, mountain: true, jumpHeight: 1,
};
export const tokiId = 10;
const toki = { ...roster[5], id: tokiId, name: "Toki", title: "The Brat", airShield: true };
export const hibikiId = 13;
const hibiki = { ...roster[4], id: hibikiId, name: "Hibiki", title: "Keeper of Hours", airDrift: 1, shieldstunReceived: 1 };
export const fairyId = 12;
const fairy = { ...roster[4], id: fairyId, name: "Fairy", title: "The Firefly",
  airDrift: 1.45, airAcceleration: 2, turnaround: 1.5 };
export function fighterStats(id: number) {
  if (id === hibikiId) return hibiki;
  if (id === fairyId) return fairy;
  return id === tokiId ? toki : id === karasuId ? karasu : roster[id] ?? roster[0];
}
export const isKarasu = (id: number) => id === karasuId;
export const jumpSquat = (id: number) => isKarasu(id) ? 2 : rules.squat;
export const hasFudo = (id: number) => isKarasu(id) || fighterConfig[id]?.strength.kind === "crouchCancel";
export const hasGaleForce = (id: number) => id === 7 || id === karasuId;
export const unlimitedGaleForce = hasGaleForce;
const canActivateGale = (g: Game, f: Fighter) => unlimitedGaleForce(f.id) || (g.training && g.infiniteGale) || f.galeCharges > 0;
export const rules = {
  min: 30,
  max: 450,
  ceiling: 40,
  body: 12,
  walk: 1.8,
  run: 3.2,
  dash: 4.6,
  duration: 10,
  tap: 12,
  acceleration: 0.65,
  reversal: 1.22,
  airBraking: 0.27,
  attackDrift: 0.55,
  autoCancel: 4,
  launch: {decay:0.939,jab:0.76,base:0.6,scale:0.34},
  freeze: {weak:3,normal:5,strong:7,sweet:7},
  air: 0.2,
  airSpeed: 2.5,
  gravity: 0.3,
  fall: 4.6,
  fast: 7.2,
  squat: 6,
  full: 6.6,
  short: 4.5,
  double: 5.8,
  hitstunBonus: 1,
  doubleJumpCancel: 3,
  buffer: 5,
  jumpCancel: 5,
  land: 3,
  shield: {
    max: 100,
    release: 3,
    drain: 0.33,
    delay: 18,
    regen: 1.25,
    penalty: 60,
    breakArmor: 20,
    slow: 0.8,
    attackerHitstun: 4,
    hitstop: 5,
  },
  galeForce: kazeGaleForce,
  tech: 7,
  techLag: 4,
  di: 0.35,
  intro: 120,
  end: 100,
  timer: 5400,
};
export const rulesetNames: Record<RulesetId, string> = {
  standard:"Standard", "one-cut":"One Cut", blitz:"Blitz", endurance:"Endurance", "iron-duel":"Iron Duel", mirror:"Mirror", "king-of-the-hill":"King of the Hill", classic:"Classic", "random-duel":"Random Duel", custom:"Custom",
};
export function presetRules(preset: RulesetId, seed = 1): MatchRules {
  const c:MatchRules={...standardRules,preset,seed};
  if(preset==="one-cut")c.hp=[1,1];
  if(preset==="blitz")c.timer=1800;
  if(preset==="endurance"){c.hp=[300,300];c.timer=10800;}
  if(preset==="iron-duel")c.shield=false;
  if(preset==="king-of-the-hill")c.timer=0;
  if(preset==="classic"){c.aerialJumps=false;c.airDashing=false;}
  if(preset==="random-duel"){c.randomFighters=true;c.randomStage=true;}
  return c;
}
export function normalizeRules(raw:unknown):MatchRules {
  if(!raw||typeof raw!=="object")return {...standardRules};
  const r=raw as Partial<MatchRules>, allowed=["standard","one-cut","blitz","endurance","iron-duel","mirror","king-of-the-hill","classic","random-duel","custom"] as const;
  const preset=allowed.includes(r.preset as never)?r.preset!:"standard";
  const base=presetRules(preset,Number.isSafeInteger(r.seed)?Math.max(1,Math.min(0x7fffffff,r.seed!)):1);
  const hp=Array.isArray(r.hp)&&r.hp.length===2?r.hp:base.hp;
  return {
    ...base,
    ...(r.cheats && { cheats: {
      ...(r.cheats.special === true && { special: true }),
      permanent: r.cheats.permanent === true,
      gravity: Number.isFinite(r.cheats.gravity) && r.cheats.gravity > 0
        ? Math.max(.05, Math.min(3, r.cheats.gravity)) : 0,
      jumps: r.cheats.jumps === true,
      vampire: r.cheats.vampire === true,
      glass: r.cheats.glass === true,
      ...(Number.isFinite(r.cheats.stretch) && r.cheats.stretch! > 0 &&
        { stretch: Math.max(.1, Math.min(4, r.cheats.stretch!)) }),
      turbo: r.cheats.turbo === true,
      combo: Number.isFinite(r.cheats.combo) && r.cheats.combo > 0 ? Math.max(.05, Math.min(10, r.cheats.combo)) : 0,
    }}), hp:[Math.max(1,Math.min(999,Number(hp[0])||base.hp[0])),Math.max(1,Math.min(999,Number(hp[1])||base.hp[1]))],
    timer:Math.max(0,Math.min(21600,Number.isInteger(r.timer)?r.timer!:base.timer)),
    bestOf:r.bestOf===1||r.bestOf===3||r.bestOf===5?r.bestOf:base.bestOf,
    shield:typeof r.shield==="boolean"?r.shield:base.shield,
    airShield:typeof r.airShield==="boolean"?r.airShield:base.airShield,
    aerialJumps:typeof r.aerialJumps==="boolean"?r.aerialJumps:base.aerialJumps,
    airDashing:typeof r.airDashing==="boolean"?r.airDashing:base.airDashing,
    damage:Math.max(.25,Math.min(3,Number(r.damage)||base.damage)),
    knockback:Math.max(.25,Math.min(3,Number(r.knockback)||base.knockback)),
    randomFighters:!!r.randomFighters, randomStage:!!r.randomStage,
  };
}
const R = rules,
  S = R.shield;
const jumpVelocity = (id: number, velocity: number) =>
  velocity * Math.sqrt(fighterStats(id).jumpHeight);
const dashVelocity = (id: number, airborne = false) =>
  R.dash * (airborne ? fighterStats(id).airDash : fighterStats(id).groundDash);
const galeActive = (f: Fighter) => hasGaleForce(f.id) && f.state === "dash" && f.move === "gale" && f.t >= R.galeForce.activeFirst - 1 && f.t < R.galeForce.activeLast && !f.galeHit;
// The break itself sets the full penalty. Only simulation frames consume it.
export const breakArmorActive = (f: Fighter) =>
  f.state === "paralyzed" && f.broken >= S.penalty - S.breakArmor;
const galeArmorActive = (f: Fighter) => hasGaleForce(f.id) && f.state === "dash" && f.move === "gale" && f.t >= R.galeForce.armorFirst - 1 && f.t < R.galeForce.armorLast && !f.galeArmorSpent;
export function bladeMultiplier(id: number, contact: number) {
  const u = Math.max(0, Math.min(1, contact));
  if (id === 0) return Math.max(1, 0.8 + 0.4 * u);
  if (id === 2) return Math.max(1, 1.2 - 0.4 * u);
  if (id === karasuId) return 1.2;
  return 1;
}
const horizontal = (k: number) => +!!(k & K.right) - +!!(k & K.left);
const vertical = (k: number) => +!!(k & K.down) - +!!(k & K.up);
const toward = (n: number, target: number, rate: number) =>
  round(n < target ? Math.min(n + rate, target) : Math.max(n - rate, target));
const inside = (x: number, p: { x: number; w: number }) =>
  x >= p.x && x <= p.x + p.w;
function fighter(id: number, x: number, face: number): Fighter {
  const f = {
    id,
    x,
    y: 231,
    vx: 0,
    vy: 0,
    face,
    hp: 100,
    shield: fighterStats(id).shieldMax,
    maxShield: fighterStats(id).shieldMax,
    broken: 0,
    regen: 0,
    guard: 0,
    state: "idle",
    t: 0,
    left: 0,
    combo: 0,
    platform: 0,
    jumps: fighterStats(id).jumps,
    doubleJumpAge: -1,
    fast: false,
    move: "",
    duck: false,
    tilt: 0,
    connected: false,
    invuln: 0,
    nx: 0,
    ny: 0,
    diX: 0,
    diY: 0,
    power: 0,
    prev: 0,
    edge: 0,
    lastL: -999,
    lastR: -999,
    dash: 0,
    jump: 0,
    attack: 0,
    aim: 0,
    tech: -999,
    drop: -1,
    short: false,
    bufferShield: 0,
    guardExit: 0,
    zone: 0,
    spent: false,wind:-33,galeCharges:hasGaleForce(id)?R.galeForce.charges:0,galeArmorSpent:false,galeHit:false,galeCancel:false,galePlantPending:false,airDashAvailable:true,
    stats: {
      dealt: 0,
      received: 0,
      sword: 0,
      combos: 0, sixes: 0, tens: 0, counters: 0, closeWins: 0,
      sweet: 0,
      blocks: 0,
      breaks: 0,
      techs: 0,
    },
  } as unknown as Fighter;
  f.blade = f.previous = pose(f);
  return f;
}
export function create(
  a: number,
  b: number,
  training = false,
  stage = 0,
  bestOf: 1 | 3 | 5 = 3,
  costumes: number[] = [0, 0],
  previousReport?: MatchReport,
  ruleset: MatchRules = { ...standardRules, bestOf },
): Game {
  ruleset = normalizeRules(ruleset);
  const randomRange = (seed: number, max: number) => {
    let x = seed | 0;
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
    x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
    return ((x ^ (x >>> 16)) >>> 0) % max;
  };
  const randomIndex=(seed:number)=>randomRange(seed,roster.length);
  if (ruleset.randomFighters) { a = randomIndex(ruleset.seed); b = randomIndex(ruleset.seed + 1); }
  if (ruleset.preset === "mirror") b = a;
  if (ruleset.randomStage) {
    // On subsequent rounds sample uniformly from every stage except the last.
    const pick = randomRange(ruleset.seed + 3, stages.length - (previousReport ? 1 : 0));
    stage = previousReport && pick >= stage ? pick + 1 : pick;
  }
  if (ruleset.preset === "random-duel") costumes = [randomRange(ruleset.seed + 5, 4), randomRange(ruleset.seed + 7, 4)];
  bestOf = ruleset.bestOf;
  const report: MatchReport = previousReport
    ? {
        ...structuredClone(previousReport),
        bestOf,
        roundNeutral: [0, 0],
        roundBestCombo: [0, 0],
        roundDamage: [0, 0],
      }
    : {
        bestOf,
        neutral: [0, 0],
        bestCombo: [0, 0],
        rounds: [],
        roundNeutral: [0, 0],
        roundBestCombo: [0, 0],
        roundDamage: [0, 0],
      };
  const width = stageWidth(stage);
  const p = [fighter(a, width * 0.33, 1), fighter(b, width * 0.67, -1)];
  p.forEach((f, i) => { if (ruleset.cheats?.stretch) {
    f.swordScale = ruleset.cheats.stretch;
    f.blade = f.previous = pose(f);
  }
  f.hp = ruleset.hp[i]; if (!ruleset.aerialJumps) f.jumps = 0; });
  if (stage === boatStage) {
    p[0].x = 148; p[0].y = 207; p[0].platform = 1;
    p[1].x = 332; p[1].y = 207; p[1].platform = 3;
  }
  return {
    tick: 0,
    clock: 0,
    phase: training ? "fight" : "intro",
    timer: ruleset.timer,
    wait: training ? 0 : R.intro,
    wins: [0, 0],
    winner: -1,
    bestOf,
    costumes: costumes.map((n) => ((n % 4) + 4) % 4),
    report,
    p,
    events: [],
    training,
    stop: 0,
    ruleset: structuredClone(ruleset),
    hillPoints: [0, 0],
    suddenDeath: false,
    stage,
    platforms: platforms(stage, 0),
    galePlatforms: [],
    masterTeleportNext: 180 + (Math.imul(ruleset.seed ^ 0x4b415241, 0x45d9f3b) >>> 24) % 150,
    masterTeleportSequence: 0,
    masterTeleport: null,
  };
}
function emit(g: Game, i: number, type: string, x = g.p[i].x, y = g.p[i].y, value?: number) {
  g.events.push({ i, type, x, y, ...(value === undefined ? {} : { value }) });
}
function state(f: Fighter, name: string, left = 0) {
  if (name !== "dash" || !hasGaleForce(f.id)) {
    f.galeArmorSpent = false;
    f.galeHit = false;
    f.galeCancel = false;
  }
  if (f.crescent) delete f.crescent;
  if (f.state === "hit" && name !== "hit") {
    delete f.slowStacks;
    delete f.slowPhase;
    delete f.wallLows;
    delete f.loopPressure;
    delete f.consecutiveLows;
  }
  delete f.bladeLauncher;
  delete f.groundedCancel;
  delete f.galeLaunch;
  delete f.flick;
  if (name !== "galeRecovery") delete f.recoil;
  f.state = name;
  f.t = 0;
  // All state timers are simulation-frame counts. Damage and sweet-spot
  // modifiers can produce fractional hitstun formulas; round those up once
  // here so a timer can never step past zero without completing its state.
  f.left = Math.max(0, Math.ceil(left));
  f.move = "";
  f.connected = f.spent = false;
  f.duck = name === "squat" || name === "crouch";
}
function beginDash(g: Game, i: number, direction: number, airborne: boolean) {
  const f = g.p[i];
  f.face = direction;
  state(f, "dash", R.duration);
  f.dash = 0;
  f.vx = f.face * dashVelocity(f.id, airborne);
  if (hasGaleForce(f.id)) {
    f.galeArmorSpent = false;
    f.galeHit = false;
    f.galeCancel = false;
    if (airborne) f.airDashAvailable = false;
  }
  emit(g, i, "dash");
}
function activateGale(g: Game, i: number) {
  const f = g.p[i];
  if (!hasGaleForce(f.id) || f.state !== "dash" || f.move === "gale" || !canActivateGale(g, f)) return false;
  f.move = "gale";
  f.t = 0;
  f.left = R.galeForce.activeLast + R.galeForce.whiffRecovery + 1;
  f.galeArmorSpent = false;
  f.galeHit = false;
  f.galeCancel = false;
  f.galePlantPending = false;
  if (f.platform < 0) {
    f.vy = 0;
    f.fast = false;
  }
  // Keep the buffered Shield press from turning the opening Gale frames
  // into a normal guard state. This applies to both dash/shield input orders.
  f.guardExit = f.left;
  f.attack = 0;
  if (!unlimitedGaleForce(f.id) && !(g.training && g.infiniteGale)) f.galeCharges--;
  emit(g, i, "galeStart");
  if (!unlimitedGaleForce(f.id)) emit(g, i, "galeSpend", f.galeCharges, 0, f.galeCharges);
  return true;
}
const galePlantLag = (g: Game) => g.ruleset.cheats?.turbo
  ? Math.ceil(R.galeForce.plantLag / 2) : R.galeForce.plantLag;

function finishAirGale(g: Game, i: number) {
  const f = g.p[i];
  if (!hasGaleForce(f.id) || !f.galePlantPending || f.platform >= 0) return false;
  f.galePlantPending = false;
  const baseCount = platforms(g.stage, g.clock).length;
  const platform = { owner: i, x: round(Math.max(0, Math.min(480 - 44, f.x - 22))), y: f.y, w: 44 };
  if (g.ruleset.cheats?.permanent) {
    f.platform = baseCount + g.galePlatforms.length;
    g.galePlatforms.push(platform);
  } else {
    const previousOrder = g.galePlatforms.map((platform) => platform.owner);
    const previousIndices = new Map(previousOrder.map((owner, index) => [owner, baseCount + index]));
    const existing = g.galePlatforms.findIndex((platform) => platform.owner === i);
    if (existing >= 0) g.galePlatforms[existing] = platform;
    else g.galePlatforms.push(platform);
    g.galePlatforms.sort((a, b) => a.owner - b.owner);
    g.galePlatforms.forEach((entry, index) => {
      const fighter = g.p[entry.owner];
      if (previousIndices.get(entry.owner) === fighter.platform)
        fighter.platform = baseCount + index;
    });
    f.platform = baseCount + g.galePlatforms.findIndex((p) => p.owner === i);
  }
  g.platforms = composePlatforms(g);
  f.vy = 0;
  f.fast = false;
  f.vx = 0;
  state(f, "galePlant", galePlantLag(g));
  emit(g, i, "galePlatform", platform.x + platform.w / 2, platform.y);
  emit(g, i, "galePlant");
  return true;
}
// Either fighter can land on a Gale platform. Track the surface by owner
// when another platform disappears and the remaining indices shift.
function retainGalePlatforms(g: Game, keep: Game["galePlatforms"]) {
  const base = g.platforms.length - g.galePlatforms.length;
  for (const f of g.p) {
    if (f.platform < base) continue;
    const owner = g.galePlatforms[f.platform - base]?.owner;
    const index = keep.findIndex(p => p.owner === owner);
    f.platform = index < 0 ? -1 : base + index;
    if (index < 0 && (playable(f) || f.state === "shield")) {
      state(f, "fall");
      f.guard = 0;
    }
  }
  g.galePlatforms = keep;
  g.platforms = composePlatforms(g);
}
function composePlatforms(g: Game): Game["platforms"] {
  return platforms(g.stage, g.clock)
    .concat(g.galePlatforms.map((p) => ({ ...p, kind: "gale" as const })));
}
function bossRandom(seed: number, sequence: number, salt: number) {
  let value = (seed ^ Math.imul(sequence + 1, 0x9e3779b1) ^ salt) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b) >>> 0;
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b) >>> 0;
  return (value ^ (value >>> 16)) >>> 0;
}
// Keep route IDs stable for snapshots and the spike's hitstop handling.
const teleportRoute = { far: 0, behind: 2, origin: 3, spike: 4 } as const;

function behindLanding(g: Game, owner: number) {
  const rival = g.p[1 - owner];
  const layout = platforms(g.stage, g.clock);
  const edge = bounds(g.stage);
  // On the boat the camera bounds include open water beyond both ends.
  const left = Math.max(edge.min, Math.min(...layout.map(p => p.x)));
  const right = Math.min(edge.max, Math.max(...layout.map(p => p.x + p.w)));
  const x = round(Math.max(left, Math.min(right, rival.x - rival.face * 58)));
  if ((rival.x - x) * rival.face < R.body) return distantLanding(g, owner);

  // Follow the rival's height in the air or off the end of a narrow ledge.
  if (g.stage === boatStage) {
    const deck = layout.findIndex(p => inside(x, p));
    if (deck < 0) return distantLanding(g, owner);
    if (rival.platform >= 0 || rival.y >= layout[deck].y)
      return { x, y: layout[deck].y, platform: deck };
  }
  const p = layout[rival.platform];
  if (p && inside(x, p)) return { x, y: p.y, platform: rival.platform };
  return { x, y: rival.y, platform: -1 };
}
function distantLanding(g: Game, owner: number) {
  const edge = bounds(g.stage);
  const opponent = g.p[1 - owner];
  const spots = platforms(g.stage, g.clock).flatMap((p, platform) => {
    const left = Math.max(edge.min, p.x + 12), right = Math.min(edge.max, p.x + p.w - 12);
    return Array.from({length: 9}, (_, k) => ({x: round(left + (right-left)*k/8), y:p.y, platform}));
  }).filter(p => Math.abs(p.x - opponent.x) >= 90);
  return spots[bossRandom(g.ruleset.seed, g.masterTeleportSequence, 0x5350494b) % spots.length];
}
function masterTeleport(g: Game) {
  const teleport = g.masterTeleport;
  if (teleport) {
    const boss = g.p[teleport.owner];
    teleport.timer--;
    boss.t = 30 - teleport.timer;
    boss.left = Math.max(0, teleport.timer);
    if (teleport.timer <= 0) {
      if (teleport.route === teleportRoute.far || teleport.route === teleportRoute.spike)
        Object.assign(teleport, distantLanding(g, teleport.owner));
      else if (teleport.route === teleportRoute.behind)
        Object.assign(teleport, behindLanding(g, teleport.owner));
      const landing = (g.ruleset.cheats?.permanent ? composePlatforms(g) : platforms(g.stage, g.clock))[teleport.platform];
      if (landing) teleport.y = landing.y;
      boss.x = teleport.x;
      boss.y = teleport.y;
      boss.vx = boss.vy = 0;
      // The origin can be a Gale surface removed during the vanish.
      // Keep the saved height and resume falling if the surface is gone.
      boss.platform = landing && inside(boss.x, landing) ? teleport.platform : -1;
      if (boss.platform >= 0) {
        boss.jumps = g.ruleset.aerialJumps ? fighterStats(boss.id).jumps : 0;
        boss.airDashAvailable = true;
        boss.doubleJumpAge = -1;
      }
      boss.drop = -1;
      boss.fast = false;
      boss.guard = 0;
      state(boss, "masterAppear", 4);
      boss.blade = boss.previous = pose(boss);
      emit(g, teleport.owner, "masterReappear", boss.x, boss.y, teleport.route);
      g.masterTeleport = null;
    }
    return;
  }
  const manual = g.ruleset.cheats?.special;
  const owner = g.p.findIndex(f => isKarasu(f.id) &&
    (!manual || (f.edge & (K.shield | K.attack))));
  if (owner < 0) return;
  const boss = g.p[owner];
  if (manual) {
    if (boss.broken || boss.guard || boss.move === "gale" || boss.move === "pursuit") return;
    const shieldFirst = (boss.edge & K.attack) && (boss.aim & K.shield) &&
      (playable(boss) || boss.state === "shield");
    // A simultaneous chord can straddle frames. Only cancel the first
    // two startup frames of a fresh, unconnected ordinary attack.
    const attackFirst = (boss.edge & K.shield) && (boss.prev & K.attack) &&
      boss.state === "attack" && boss.t <= 2 && !boss.spent && !boss.crescent;
    if (!shieldFirst && !attackFirst) return;
  } else {
    if (g.clock < g.masterTeleportNext) return;
    if (boss.move === "pursuit" || ["hit", "ko", "victory", "shield", "attack", "galePlant", "galeRecovery", "timeLock", "paralyzed"].includes(boss.state)) {
      g.masterTeleportNext = g.clock + 24;
      return;
    }
  }
  vanish(g, owner, false);
}
function vanish(g: Game, owner: number, spike: boolean) {
  const boss = g.p[owner];
  const sequence = g.masterTeleportSequence++;
  const roll = bossRandom(g.ruleset.seed, sequence, 0x54504f52) % 10;
  const route = spike ? teleportRoute.spike : roll < 6 ? teleportRoute.far
    : roll < 9 ? teleportRoute.behind : teleportRoute.origin;
  const { x, y, platform } = boss;
  g.masterTeleport = { owner, timer: 30, route, x, y, platform };
  g.masterTeleportNext = g.clock + 330 + bossRandom(g.ruleset.seed, sequence, 0x54504e58) % 210;
  emit(g, owner, "masterVanish", boss.x, boss.y, route);
  boss.vx = boss.vy = 0;
  boss.platform = -1;
  boss.edge = boss.bufferShield = boss.attack = boss.jump = boss.dash = 0;
  boss.invuln = 0;
  state(boss, "masterVanish", 30);
}
function playable(f: Fighter) {
  return ["walk", "run", "idle", "dash", "rise", "fall", "crouch"].includes(
    f.state,
  );
}
function capture(g: Game, f: Fighter, key: number) {
  const e = key & ~f.prev;
  f.prev = key;
  if (f.state === "masterVanish") return;
  if (f.crescent && f.crescent.taps !== undefined) {
    if (e & K.attack) f.crescent.taps = Math.min(3, f.crescent.taps + 1);
    return;
  }
  f.edge |= e;
  if (e & K.attack && f.state !== "galeRecovery") {
    f.attack = R.buffer;
    f.aim = key;
  }
  if (e & K.jump && f.state !== "galeRecovery") f.jump = R.buffer;
  if (e & K.shield && !f.broken && f.state !== "galeRecovery") {
    f.tech = g.clock;
    f.bufferShield = R.buffer;
    f.guardExit = 0;
  }
  if (f.state === "squat" && !(key & K.jump)) f.short = true;
  const d = horizontal(key);
  if (
    e & K.dash &&
    f.state !== "hit" &&
    (playable(f) || f.state === "attack" || f.state === "shield")
  )
    f.dash = d || f.face;
  if (d && e & (K.left | K.right)) {
    const last = d > 0 ? "lastR" : "lastL";
    if (g.tick - f[last] <= R.tap) {
      if (!(key & K.dashKeyOnly) && f.platform >= 0 && (playable(f) || f.state === "shield")) f.dash = d;
      else if (!(key & K.dashKeyOnly) && f.platform < 0 && f.state !== "dash" && (playable(f) || f.state === "attack" || f.state === "shield")) f.dash = d;
      f[last] = -999;
    } else f[last] = g.tick;
  }
}
function strike(f: Fighter, name: string) {
  if (f.move === "pursuit") f.vx *= 0.18;
  const m = moves[name];
  // Up air can cancel the double-jump burst only immediately after takeoff.
  if (
    name === "uair" &&
    f.platform < 0 &&
    f.doubleJumpAge >= 0 &&
    f.doubleJumpAge <= R.doubleJumpCancel
  ) {
    f.vy = 0;
    f.doubleJumpAge = -1;
  }
  // Start the wind-up at the previous blade angle, including on jump and turnaround.
  const {tip,hand}=f.blade
  f.wind=Math.atan2(tip.y-hand.y,(tip.x-hand.x)*f.face)*180/Math.PI
  const weakness = fighterStats(f.id).weakness;
  const extra = weakness.kind === "tiltRecovery" && ["forward", "up", "low"].includes(name)
    ? Math.max(1, Math.round(m.recovery * weakness.amount)) : 0;
  state(f, "attack", m.startup + m.active + m.recovery + extra);
  f.move = name;
  f.tilt = vertical(f.aim);
  f.attack = 0;
  f.duck = name === "low";
  if (name === "rush") f.vx = f.face * dashVelocity(f.id);
  else if (!m.lag)
    f.vx =
      f.face *
      Math.max(
        f.face * f.vx * 0.88,
        ["jab", "second", "third"].includes(name) ? 0.85 : 0.35,
      );
}
function guardDrain(g: Game, i: number, cost: number) {
  const f = g.p[i];
  f.shield =
    g.training && (g.infiniteShield || f.infiniteGuard)
      ? f.maxShield
      : Math.max(0, round(f.shield - cost * (f.id === 5 && f.platform >= 0 ? 2 : 1)));
  f.regen = S.delay;
  if (!f.shield) {
    f.broken = S.penalty;
    f.shield = 0;
    f.stats.breaks++;
    f.guard = 0;
    f.vx = f.vy = 0;
    f.fast = false;
    state(f, "paralyzed", S.penalty);
    emit(g, i, "break");
  }
}
function launch(g: Game, i: number, speed: number, doubleJump = false) {
  const f = g.p[i];
  f.vy = -jumpVelocity(f.id, speed);
  f.doubleJumpAge = doubleJump ? 0 : -1;
  f.platform = -1;
  f.fast = false;
  f.jump = 0;
  state(f, "rise");
  emit(g, i, "jump");
}
function actions(g: Game, i: number) {
  const f = g.p[i],
    dir = horizontal(f.prev);
  if (f.state === "masterVanish") return;
  if (f.electric) f.electric--;
  if (f.id === hibikiId && f.state === "shield" && !f.guard && (f.edge & K.attack)) {
    state(f, "counter", 34);
    f.attack = f.bufferShield = f.jump = f.dash = 0;
  }
  if (f.id === fairyId) {
    const tap = !!(f.edge & K.jump);
    const double = tap && f.jumpWindow && (f.prev & K.floatDouble);
    f.jumpHeld = f.prev & K.jump ? (f.jumpHeld || 0) + 1 : 0;
    f.jumpWindow = tap ? 16 : Math.max(0, (f.jumpWindow || 0) - 1);
    // A very fast second tap can land during jump squat.
    if (double && f.state === "squat") {
      f.floatQueued = true;
      f.jump = 0;
    }
    if (f.state !== "squat" && f.state !== "rise") delete f.floatQueued;
    if (f.platform >= 0) {
      delete f.floatFrames;
      f.floatWindow = 0;
    } else if (playable(f) || f.state === "attack") {
      if (f.floatFrames === undefined && (double || f.floatQueued || (f.prev & K.floatHold && f.jumpHeld === 14))) {
        f.floatFrames = 90;
        delete f.floatQueued;
        f.jump = f.jumpWindow = 0;
      }
      if (f.edge & K.down) {
        if (f.floatFrames) f.floatFrames = 0;
        f.floatWindow = 10;
      } else if (f.floatWindow) {
        if ((f.edge & K.up) && f.floatFrames === undefined) {
          // A shared Up/Jump press belongs to the float gesture.
          if (f.edge & K.jump) f.jump = 0;
          f.floatFrames = 90;
          f.floatWindow = 0;
        } else f.floatWindow--;
      }
      if (f.floatFrames) {
        if (f.jump || f.dash) f.floatFrames = 0;
        else { f.fast = false; f.vy = 0; }
      }
    } else {
      f.floatWindow = 0;
      if (f.floatFrames) f.floatFrames = 0;
    }
  }
  // Keep Karasu's quick takeoff, but allow a release through frame six.
  if (isKarasu(f.id) && f.state === "rise" && f.doubleJumpAge < 0 &&
      f.t <= R.squat - jumpSquat(f.id) && !(f.prev & K.jump) && !f.short) {
    f.short = true;
    f.vy = Math.max(f.vy, -jumpVelocity(f.id, R.short) + R.gravity * (g.ruleset.cheats?.gravity || 1) * f.t);
  }
  if (f.flick && !--f.flick) delete f.flick;

  const squat = jumpSquat(f.id);
  // The confirmed third hit holds the opponent through the rising cut.
  // Both positions come from the impact snapshot, including during rollback.
  let arc = f.crescent;
  const target = g.p[1 - i];
  // The seal outlasts the return arc. Allow a reaction after recovery
  // only while the original fourth hit still has the rival in stun.
  if (f.sealUntil !== undefined) {
    if (g.tick > f.sealUntil || target.combo !== 4 || target.state !== "hit" ||
        (!arc && !playable(f) && f.state !== "land")) delete f.sealUntil;
    else if (!arc && (f.edge & K.attack)) {
      arc = {x:f.x, y:f.y, targetX:target.x, targetY:target.y, taps:1};
    }
  }
  if (arc?.taps && (f.connected || f.sealUntil !== undefined) && arc.taps > (arc.rung ?? 0) && target.state === "hit" && target.hp > 0) {
    delete f.sealUntil;
    f.platform = -1;
    f.fast = false;
    const rung = (arc.rung ?? 0) + 1;
    strike(f, "crescent");
    f.vx = f.vy = 0;
    target.platform = -1;
    arc = f.crescent = { taps: arc.taps, rung, x:f.x, y:f.y, targetX:target.x,
      liftFrom:target.y, targetY:Math.max(R.ceiling + 23, target.y - 27) };
  }
  if (arc && f.left > 0) {
    // Turbo compresses only the return path, preserving the impact and origin.
    f.t += g.ruleset.cheats?.turbo && f.connected ? 2 : 1;
    const t = f.t;
    f.left--;
    if (arc.liftFrom !== undefined && !f.spent) {
      target.y = round(arc.liftFrom + (arc.targetY - arc.liftFrom) * t / (moves.crescent.startup + 1));
    }
    Object.assign(f, crescentPosition(arc, t));
    f.edge = f.attack = f.jump = f.dash = f.bufferShield = 0;
    f.invuln = f.left + 1;
    return;
  }
  // A clean hit buys Karasu one rising dash cancel, even from the floor.
  // Aim once after DI resolves. The dash then travels ballistically.
  if (f.id === karasuId && f.state === "attack" && f.connected && f.dash &&
      g.ruleset.airDashing && target.state === "hit" && target.combo < 3) {
    const direction = f.dash;
    f.platform = -1;
    f.attack = f.jump = f.bufferShield = 0;
    f.fast = false;
    f.vy = Math.max(-7, Math.min(-1.6, target.vy + (target.y - f.y) / 7));
    beginDash(g, i, direction, true);
    f.move = "pursuit";
    f.vx = direction * 7;
    emit(g, i, "masterPursuit", f.x, f.y, direction);
  }
  if (f.doubleJumpAge >= 0) {
    if (f.doubleJumpAge >= R.doubleJumpCancel) f.doubleJumpAge = -1;
    else f.doubleJumpAge++;
  }
  if (f.invuln) f.invuln--;
  if (f.broken) {
    if (!--f.broken) {
      f.shield = f.maxShield;
      if (f.state === "paralyzed") state(f, f.platform >= 0 ? "idle" : "fall");
    } else if (f.state === "paralyzed") {
      f.edge = f.jump = f.attack = f.dash = f.bufferShield = 0;
      f.t++;
      f.left = f.broken;
      return;
    }
  } else if (f.regen) f.regen--;
  else if (f.state !== "shield")
    f.shield = Math.min(f.maxShield, round(f.shield + S.regen));
  if (hasGaleForce(f.id) && f.state === "dash" && f.move === "gale" && f.t >= R.galeForce.activeLast && !f.galeHit) {
    f.fast = false;
    state(f, "galeRecovery", R.galeForce.whiffRecovery);
    f.attack = f.jump = f.dash = 0;
    emit(g, i, "galeWhiff");
  }
  if (hasGaleForce(f.id) && f.state === "dash" && f.move === "gale" && f.galeHit && f.galePlantPending) {
    // A hit suspends Kaze until the bash animation ends. Jump or sword
    // follow-ups can cancel the hold after hitstop, at which point the same
    // platform is placed under him before the buffered action is processed.
    if (f.t >= R.galeForce.activeLast || f.jump || f.attack) finishAirGale(g, i);
  }
  // Shield may arrive just after the dash edge (for example, dash, then
  // Shield on the next key event). Accept that fresh press only during the
  // first few frames of an ordinary dash; later Shield remains ordinary guard.
  if (
    hasGaleForce(f.id) && f.state === "dash" && f.move !== "gale" &&
    f.t <= R.galeForce.shieldInputWindow && (f.edge & K.shield) &&
    !f.broken && canActivateGale(g, f)
  ) activateGale(g, i);
  if (
    hasGaleForce(f.id) && f.move !== "gale" && f.dash &&
    (f.prev & K.shield) && !f.broken
  ) {
    const groundedStart = f.platform >= 0 && (playable(f) || f.state === "shield");
    const aerialStart = f.platform < 0 && g.ruleset.airDashing && f.airDashAvailable && (playable(f) || f.state === "attack" || f.state === "shield");
    if (groundedStart || aerialStart) {
      beginDash(g, i, f.dash, f.platform < 0);
      if (canActivateGale(g, f)) activateGale(g, i);
      f.guardExit = f.move === "gale" ? f.left : R.duration;
    }
  }
  if (
    f.state === "squat" &&
    f.attack &&
    (f.edge & K.attack) &&
    f.t < R.jumpCancel &&
    (f.aim & K.up)
  ) {
    // A buffered Up + Attack can cancel jump squat into the grounded up slash.
    f.jump = 0;
    strike(f, "up");
  }
  if (f.recoil && f.platform < 0) f.left = Math.max(11, f.left);
  if (f.left <= 0) {
    if (f.state === "squat")
      launch(g, i, !f.short && f.prev & K.jump ? R.full : R.short);
    else if (f.state === "dash")
      state(
        f,
        f.platform < 0 ? (f.vy < 0 ? "rise" : "fall") : dir === f.face ? "run" : "idle",
      );
    else if (!playable(f) && f.state !== "shield")
      state(f, f.platform >= 0 ? "idle" : f.vy < 0 ? "rise" : "fall");
  }
  if (hasGaleForce(f.id) && f.state === "galePlant") {
    const baseCount = platforms(g.stage, g.clock).length;
    const ownedPlatform = g.galePlatforms[f.platform - baseCount]?.owner === i ? f.platform - baseCount : -1;
    if (
      f.edge & K.down && ownedPlatform >= 0 &&
      f.platform === baseCount + ownedPlatform
    ) {
      // The short Gale plant is a real, one-way platform. A fresh Down
      // releases Kaze immediately instead of waiting out the pose timer.
      f.drop = f.platform;
      f.platform = -1;
      f.vy = 1.5;
      f.fast = false;
      state(f, "drop", 3);
      emit(g, i, "drop");
    } else if (f.jump && f.platform >= 0) {
      state(f, "squat", squat);
      f.jump = 0;
      f.short = !(f.prev & K.jump);
      if (f.attack) f.attack = Math.max(f.attack, squat + 1);
    } else if (f.attack && f.platform >= 0) {
      const x = horizontal(f.aim), y = vertical(f.aim);
      if (x) f.face = x;
      strike(f, x ? "forward" : y < 0 ? "up" : y > 0 ? "low" : "jab");
    }
  }
  if (
    f.state === "attack" &&
    f.attack &&
    !f.flick && ["jab", "second"].includes(f.move) &&
    (f.spent || f.t >= moves[f.move].startup + moves[f.move].active)
  )
    strike(f, f.move === "jab" ? "second" : "third");
  if (f.state === "attack" && f.move === "up" && f.connected && f.jump && f.platform >= 0) {
    state(f, "squat", squat);
    f.jump = 0;
    f.short = !(f.prev & K.jump);
    if (f.attack) f.attack = Math.max(f.attack, squat + 1);
    emit(g, i, "upJumpCancel");
  }
  if (f.state === "shield" && f.platform < 0 && !fighterStats(f.id).airShield) {
    state(f, f.vy < 0 ? "rise" : "fall");
    f.guard = 0;
  }
  if (f.state === "shield") {
    if (f.dash && (f.platform >= 0 || (g.ruleset.airDashing && (!hasGaleForce(f.id) || f.airDashAvailable)))) {
      const direction = f.dash;
      emit(g, i, "shieldDash");
      f.jump = f.dash = 0;
      beginDash(g, i, direction, f.platform < 0);
      f.attack = 0;
      f.guardExit = R.duration;
    } else if (f.jump && f.platform >= 0) {
      state(f, "squat", squat);
      f.jump = 0;
      f.short = !(f.prev & K.jump);
      if (f.attack) f.attack = Math.max(f.attack, squat + 1);
      emit(g, i, "shieldJump");
    } else if (f.jump && f.platform < 0 && f.jumps) {
      f.jumps--;
      launch(g, i, R.double, true);
      emit(g, i, "shieldJump");
    } else if (f.guard) f.guard--;
    else if (!(f.prev & K.shield)) state(f, "release", S.release);
    else if (dir) f.face = dir;
  }
  if (playable(f)) {
    f.combo = 0;
    if (f.platform >= 0) {
      if (f.jump && !(hasGaleForce(f.id) && f.state === "dash" && f.move === "gale" && !f.galeCancel)) {
        state(f, "squat", squat);
        f.jump = 0;
        f.short = !(f.prev & K.jump);
        // Keep a simultaneous Jump + Attack buffered through the longer squat.
        if (f.attack) f.attack = Math.max(f.attack, squat + 1);
      } else if (g.ruleset.shield && (f.prev & K.shield || f.bufferShield) && !f.broken && !f.guardExit) {
        state(f, "shield");
        f.vx = f.bufferShield = 0;
      } else if (f.attack && !(hasGaleForce(f.id) && f.state === "dash" && f.move === "gale" && !f.galeHit)) {
        const x = horizontal(f.aim),
          y = vertical(f.aim);
        const rush =
          (f.state === "run" || f.state === "dash") && (!x || x === f.face);
        if (x) f.face = x;
        strike(
          f,
          rush ? "rush" : x ? "forward" : y < 0 ? "up" : y > 0 ? "low" : "jab",
        );
      } else if (canDropThrough(g.stage, f.platform) && f.edge & K.down) {
        f.drop = f.platform;
        f.platform = -1;
        f.vy = 1.5;
        state(f, "drop", 3);
        emit(g, i, "drop");
      } else if ((f.dash || (f.state === "dash" && dir === -f.face)) && (f.move !== "gale" || f.galeHit)) {
        beginDash(g, i, f.dash || dir, false);
      } else if (f.state !== "dash") {
        if (f.state === "run" && dir !== f.face) state(f, "idle");
        if (dir) f.face = dir;
        const name =
          f.prev & K.down
            ? "crouch"
            : dir
              ? f.state === "run"
                ? "run"
                : "walk"
              : "idle";
        if (name !== f.state) state(f, name);
        const speed = (name === "run" ? R.run : name === "walk" ? R.walk : 0) * fighterStats(f.id).ground;
        f.vx = toward(
          f.vx,
          dir * speed * (f.broken ? S.slow : 1),
          dir * f.vx < 0
            ? R.reversal * fighterStats(f.id).turnaround * effectFactor(f.id, "groundAcceleration")
            : R.acceleration * (dir ? fighterStats(f.id).groundAcceleration : fighterStats(f.id).turnaround),
        );
      }
    } else {
      if (!g.ruleset.aerialJumps) f.jump = 0;
      if (!g.ruleset.airDashing) f.dash = 0;
      if (f.jump && f.jumps && g.ruleset.aerialJumps && !(hasGaleForce(f.id) && f.state === "dash" && f.move === "gale" && !f.galeHit)) {
        f.jumps--;
        launch(g, i, R.double, true);
      }
      if (g.ruleset.shield && g.ruleset.airShield && (f.prev & K.shield || f.bufferShield) && !f.broken && !f.guardExit && fighterStats(f.id).airShield) {
        state(f, "shield");
        f.vx = f.bufferShield = 0;
      } else if (f.dash && f.platform < 0 && g.ruleset.airDashing && (!hasGaleForce(f.id) || f.airDashAvailable)) {
        f.face = f.dash;
        const bufferedAttack = f.attack;
        f.jump = 0;
        state(f, "dash", R.duration);
        f.vx = f.face * dashVelocity(f.id, true);
        if (hasGaleForce(f.id)) f.airDashAvailable = false;
        emit(g, i, "dash");
        if (bufferedAttack) {
          const x = horizontal(f.aim), y = vertical(f.aim);
          strike(f, y < 0 ? "uair" : y > 0 ? "dair" : x === 0 ? "nair" : x === f.face ? "fair" : "bair");
        }
      } else if (f.attack) {
        const x = horizontal(f.aim),
          y = vertical(f.aim);
        strike(
          f,
          y < 0
            ? "uair"
            : y > 0
              ? "dair"
              : x === 0
                ? "nair"
                : x === f.face
                  ? "fair"
                  : "bair",
        );
      }
    }
  } else if (f.state === "attack" && f.platform < 0 && f.dash) {
    f.face = f.dash;
    f.attack = f.jump = 0;
    state(f, "dash", R.duration);
    f.vx = f.face * dashVelocity(f.id, true);
    if (hasGaleForce(f.id)) f.airDashAvailable = false;
    emit(g, i, "dash");
  }
  if (f.state === "squat" && dir && Math.abs(f.vx) <= R.walk * fighterStats(f.id).ground)
    f.vx = toward(f.vx, dir * R.walk * fighterStats(f.id).ground, R.acceleration * fighterStats(f.id).groundAcceleration);
  if (f.bufferShield) f.bufferShield--;
  if (f.guardExit) f.guardExit--;
  if (f.state === "shield") guardDrain(g, i, S.drain);
  if (f.platform < 0 && (playable(f) || f.state === "attack")) {
    if (
      f.edge & K.down &&
      f.vy >= 0 &&
      !f.fast &&
      !(f.state === "attack" && f.t === 0)
    ) {
      f.fast = true;
      emit(g, i, "fast");
    }
    if (f.state !== "dash") {
      const stats = fighterStats(f.id);
      const reversing = dir * f.vx < 0;
      const rate = (reversing ? R.airBraking : R.air) *
        (dir ? stats.airAcceleration : stats.turnaround) *
        (reversing ? stats.turnaround : 1) * (f.state === "attack" ? R.attackDrift : 1);
      const maxAirSpeed = R.airSpeed * fighterStats(f.id).airDrift;
      if (dir || Math.abs(f.vx) > maxAirSpeed)
        f.vx = toward(
          f.vx,
          dir * maxAirSpeed,
          dir === Math.sign(f.vx) && Math.abs(f.vx) > maxAirSpeed ? 0.05 : rate,
        );
      else f.vx = toward(f.vx, 0, 0.03);
    }
  }
  if (f.state === "attack" && f.platform >= 0)
    f.vx = toward(f.vx, 0, f.move === "rush" ? 0.17 : 0.12);
  if (["land", "galePlant", "tech", "shield", "release"].includes(f.state))
    f.vx = toward(f.vx, 0, 0.55);
  f.edge = f.dash = 0;
  if (f.attack) f.attack--;
  if (f.jump) f.jump--;
  f.t++;
  if (f.left) f.left--;
}
function tech(g: Game, i: number) {
  const f = g.p[i];
  if (f.state !== "hit" || f.bladeLauncher || f.broken || g.clock - f.tech > R.tech) return false;
  state(f, "tech", R.techLag);
  f.vx = f.vy = 0;
  f.combo = 0;
  f.tech = -999;
  f.stats.techs++;
  emit(g, i, "tech");
  return true;
}
function land(g: Game, i: number, j: number) {
  const f = g.p[i],
    m = moves[f.move];
  f.y = g.platforms[j].y;
  f.platform = j;
  f.vy = 0;
  f.fast = false;
  f.jumps = fighterStats(f.id).jumps;
  if (hasGaleForce(f.id)) f.airDashAvailable = true;
  f.doubleJumpAge = -1;
  f.drop = -1;
  if (f.state === "shield" && (f.prev & K.shield)) {
    f.vx = 0;
    return;
  }
  if (f.state === "hit") {
    if (f.bladeLauncher) {
      f.left = Math.min(f.left, 2);
      return;
    }
    tech(g, i);
    return;
  }
  if (hasGaleForce(f.id) && f.galePlantPending) {
    f.galePlantPending = false;
    f.vx = 0;
    state(f, "galePlant", galePlantLag(g));
    emit(g, i, "galePlant");
    return;
  }
  if (f.state === "galeRecovery") {
    if (f.recoil) {
      f.left = Math.max(f.left, 10);
      f.vx = 0;
    }
    emit(g, i, "land");
    return;
  }
  const lag =
    m?.lag && f.left > R.autoCancel ? m.lag : f.id === karasuId ? 1 : R.land;
  state(f, "land", lag);
  emit(g, i, "land");
}
function physics(g: Game, i: number, old: Game["platforms"]) {
  const f = g.p[i];
  if (f.state === "masterVanish" || f.state === "paralyzed") return;
  if (f.state === "timeLock") return;
  // Half a stack slows launch to 82%. Full stacks give 65%, 50%, then 35%.
  if (f.slowStacks && f.state === "hit" && f.platform < 0) {
    const speed = f.slowStacks < 1 ? 82 : 80 - 15 * f.slowStacks;
    f.slowPhase = (f.slowPhase || 0) + speed;
    if (f.slowPhase < 100) return;
    f.slowPhase -= 100;
  }
  const attacker = g.p[1 - i];
  if (f.crescent || (attacker.crescent && !attacker.spent)) return;
  const edge = bounds(g.stage);
  const x = f.x,
    y = f.y;
  // Small positional adjustment during hitstun leaves launch velocity and stun intact.
  const steer = f.state === "hit" && f.platform < 0 && fighterStats(f.id).di === .5;
  const dx = steer ? horizontal(f.prev) : 0, dy = steer ? vertical(f.prev) : 0;
  const drift = .08 * (g.ruleset.cheats?.combo || 1) / (Math.hypot(dx, dy) || 1);
  f.x = round(f.x + f.vx + dx * drift);
  if (f.x <= edge.min || f.x >= edge.max) {
    f.x = Math.max(edge.min, Math.min(edge.max, f.x));
    if (f.vx) {
      tech(g, i);
      f.vx = 0;
    }
  }
  if (f.platform >= 0) {
    const p = g.platforms[f.platform];
    f.y = p.y;
    if (!inside(f.x, p)) {
      // Step between overlapping deck planks, leaving the ship only at its ends.
      if (g.stage === boatStage && !canDropThrough(g.stage, f.platform)) {
        const neighbor = f.platform + Math.sign(f.vx);
        if (neighbor >= 0 && !canDropThrough(g.stage, neighbor) && inside(f.x, g.platforms[neighbor])) {
          f.platform = neighbor;
          f.y = g.platforms[neighbor].y;
          return;
        }
      }
      f.platform = -1;
      if (playable(f) || f.state === "shield") {
        state(f, "fall");
        f.guard = 0;
      }
    }
  }
  if (f.platform < 0) {
    const galeSuspended = hasGaleForce(f.id) && f.state === "dash" && f.move === "gale";
    if (galeSuspended) {
      // Gale Force holds Kaze at his activation height. A whiff releases him
      // when the active animation ends; a hit creates the temporary platform.
      f.vy = 0;
      f.fast = false;
    }
    const next = round(y + (f.fast ? R.fast : f.vy) + dy * drift);
    if (next < R.ceiling) {
      f.y = R.ceiling;
      f.vy = 0;
      tech(g, i);
    } else f.y = next;
    let earliest = 2,
      index = -1;
    // Temporary Gale platforms are removed as soon as their owner leaves.
    // A drop-through reference can outlive that platform by a frame, so
    // clear it safely instead of dereferencing a missing old platform.
    if (f.drop >= 0 && (!old[f.drop] || y > old[f.drop].y + 2)) f.drop = -1;
    for (let j = 0; j < g.platforms.length; j++) {
      const p = g.platforms[j],
        p0 = old[j];
      if (!p0) continue; // a Gale platform added this frame starts colliding next frame
      const from = p0.y - y,
        to = p.y - next;
      if (j === f.drop || from < 0 || to > 0 || to >= from || next < y)
        continue;
      const frac = from / (from - to);
      if (frac < earliest && inside(x + (f.x - x) * frac, p)) {
        earliest = frac;
        index = j;
      }
    }
    if (index >= 0) land(g, i, index);
    else if (f.floatFrames) { f.floatFrames--; f.vy = 0; }
    else if (galeSuspended) f.vy = 0;
    else {
      f.vy = f.fast ? R.fast : round(Math.min(R.fall, f.vy + R.gravity * (g.ruleset.cheats?.gravity || 1)));
      if (f.vy >= 0 && f.state === "rise") state(f, "fall");
    }
  }
  if (f.state === "hit") f.vx = round(f.vx * R.launch.decay);
}
function separate(g: Game) {
  const edge = bounds(g.stage);
  const [a, b] = g.p[0].x <= g.p[1].x ? g.p : [g.p[1], g.p[0]];
  if (
    a.platform < 0 ||
    b.platform !== a.platform ||
    b.x - a.x >= R.body ||
    [a, b].some(
      (f) => f.state === "dash" || f.move === "rush",
    )
  )
    return;
  const x = round(
    Math.min(edge.max - R.body, Math.max(edge.min, (a.x + b.x - R.body) / 2)),
  );
  a.x = x;
  b.x = round(x + R.body);
}
function hillControl(g: Game) {
  if(g.ruleset.preset!=="king-of-the-hill")return;
  const [a,b]=g.p;
  const edge=bounds(g.stage),outside=(f:Fighter)=>f.hp<=0||f.x<edge.min-24||f.x>edge.max+24||f.y>300;
  if(outside(a)||outside(b)){
    const floorIndex = g.stage === boatStage ? 2 : 0;
    const floor = g.platforms[floorIndex];
    const center = floor.x + floor.w / 2;
    for(const [i,f] of g.p.entries()){
      f.hp=g.ruleset.hp[i];f.shield=f.maxShield;f.broken=0;f.x=center+(i?36:-36);f.y=g.platforms[floorIndex].y;f.vx=f.vy=0;f.platform=floorIndex;f.jumps=fighterStats(f.id).jumps;f.fast=false;f.invuln=30;state(f,"idle");f.blade=f.previous=pose(f);
    }
    emit(g,0,"respawn");
    return;
  }
  const inZone=(f:Fighter)=>Math.abs(f.x-240)<=34&&f.platform>=0;
  const one=inZone(a),two=inZone(b);
  if(one!==two){const i=one?0:1;g.hillPoints[i]++;if(g.hillPoints[i]%60===0)emit(g,i,"control",240,231);}
  const winner=g.hillPoints.findIndex((n)=>n>=1800);
  if(winner>=0){g.winner=winner;g.wins[winner]++;finishRound(g);}
}
function direction(f: Fighter, influence: number) {
  if (f.groundedCancel) return;
  if (f.bladeLauncher) {
    f.platform = -1;
    return;
  }
  const x = horizontal(f.prev),
    y = vertical(f.prev),
    n = Math.hypot(x, y) || 1;
  f.diX = x / n;
  f.diY = y / n;
  const weight = f.slowStacks ? .62 : fighterStats(f.id).di * (f.galeLaunch ? 0.8 : 1);
  const vx = (1 - weight) * f.nx + weight * influence * f.diX,
    vy = (1 - weight) * f.ny + weight * influence * f.diY;
  // Equal and opposite launch and DI vectors cancel. Keep the original launch in that case.
  const magnitude = Math.hypot(vx, vy);
  if (magnitude < 1e-8) {
    f.platform = -1;
    return;
  }
  const k = f.power / magnitude;
  f.vx = round(vx * k);
  f.vy = round(vy * k);
  f.platform = -1;
}
const jabSequence = ["jab", "second", "third"];
function escapeLoop(g: Game, victim: Fighter, move: string, side: number) {
  // Only consecutive damaging contacts in the same hitstun string count.
  const edge = bounds(g.stage);
  const pinned = g.stage !== boatStage &&
    (side > 0 ? victim.x >= edge.max - 1 : victim.x <= edge.min + 1);
  const lows = victim.state === "hit" ? victim.wallLows ?? 0 : 0;
  // Six jab hits or three lows worth of pressure. A partial jab string
  // still counts when the attacker switches moves, even away from a wall.
  const prior = victim.state === "hit" ? victim.loopPressure ?? 0 : 0;
  const weight = move === "low" ? 2 : jabSequence.includes(move) ? 1 : 0;
  victim.loopPressure = weight ? prior + weight : 0;
  victim.consecutiveLows = move === "low" ? (victim.consecutiveLows ?? 0) + 1 : 0;
  victim.wallLows = move === "low" && pinned ? lows + 1 : 0;
  // Pure lows still need a wall. Six jab hits count even if the
  // attacker restarts the jab instead of completing the finisher.
  const includesJab = victim.loopPressure > victim.consecutiveLows * 2;
  return victim.wallLows >= 3 || (includesJab && victim.loopPressure >= 6);
}

function resolve(g: Game, old: ReturnType<typeof hurt>[], before: {x:number;y:number;face:number}[]) {
  // Capture both contacts before applying stun so a simultaneous hit trades.
  const hits = g.p.map((f, i) => {
    const gale = galeActive(f);
    if (!f.blade.active && !gale) return null;
    const o = g.p[1 - i];
    if (o.invuln || f.spent || o.state === "masterVanish") return null;
    if (o.bladeLauncher && f.move === o.bladeLauncher) return null;
    const block = o.state === "shield";
    const shield = (p: { x: number; y: number }) => [
      { x: p.x, y: p.y - 15, r: shieldRadius },
    ];
    const prior = old[1 - i][2];
    const c = contact(
      gale ? galeShoulder(f, before[i].x, before[i].y, before[i].face, false) : f.previous,
      gale ? galeShoulder(f) : f.blade,
      block ? shield({ x: prior.x, y: prior.y + 6 }) : old[1 - i],
      block ? shield(o) : hurt(o),
      gale ? galeShoulderRadius : undefined,
    );
    if (!c) return null;
    const move = gale ? "gale" : f.move,
      m = gale ? undefined : moves[move];
    const mult = gale ? 1 : bladeMultiplier(f.id, c.u);
    const side =
      move === "bair"
        ? -f.face
        : move === "nair" || move === "uair" || move === "up"
          ? Math.sign(o.x - f.x) || f.face
          : f.face;
    return { c, move, m, mult, side, block, gale, armored: galeArmorActive(o) };
  });
  // Apply healing after both contacts so simultaneous hits cannot revive a KO.
  const healing = [0, 0];
  hits.forEach((h, i) => {
    if (!h) return;
    const { c, m, mult, side, block, move, gale, armored } = h;
    const f = g.p[i],
      o = g.p[1 - i];
    if (o.state === "counter" && o.t <= 10) {
      state(f, "timeLock", 46);
      f.vx = f.vy = 0;
      f.spent = true;
      f.galePlantPending = false;
      state(o, "release", 4);
      o.stats.counters++;
      g.stop = 6;
      return;
    }
    const sweet = !gale && mult > 1;
    const opening = !block && o.state !== "hit";
    const firstBlood = opening && fighterStats(f.id).firstBlood;
    const baseDamage = (gale ? R.galeForce.damage : m!.damage) * mult * g.ruleset.damage;
    const damage = Math.round(baseDamage * (firstBlood ? schoolPassives.blade.multiplier : 1));
    f.zone = round(c.u);
    f.spent = true;
    if (block) {
      o.stats.blocks++;
      if (f.id === 3) o.electric = 7;
      const shieldDamage = gale ? R.galeForce.shieldDamage * g.ruleset.damage : damage * 1.8 * (move === "low" ? 2 : 1);
      const stunScale = gale ? R.galeForce.shieldstun : 1;
      o.guard = Math.max(1, Math.round((3 + (gale ? moves.jab.damage * g.ruleset.damage : damage) * 0.58) * stunScale * fighterStats(f.id).shieldstunInflicted * fighterStats(o.id).shieldstunReceived));
      if (move === "low") o.guard += 2;
      const mountainScale = fighterStats(o.id).mountain ? schoolPassives.mountain.shieldPushback : 1;
      o.vx = side * (1.8 + (gale ? moves.jab.damage : damage) * 0.19) * mountainScale;
      f.vx = -side * 1.35 * mountainScale;
      guardDrain(g, 1 - i, g.ruleset.cheats?.glass ? o.maxShield : shieldDamage);
      if (gale) {
        f.galeHit = true;
        state(f, "galeRecovery", o.guard + S.release + R.galeForce.shieldAdvantage);
        f.recoil = true;
        f.platform = -1;
        f.vy = -2.0;
        f.fast = false;
        f.attack = f.jump = f.dash = f.bufferShield = 0;
        emit(g, i, "galeBlock", c.x, c.y);
      } else f.left += R.shield.attackerHitstun;
      emit(g, 1 - i, "block", c.x, c.y);
      g.stop = Math.max(g.stop, R.shield.hitstop);
      return;
    }
    // Scale only HP loss. Keep the original damage for stun and guard physics.
    const aerial = gale ? f.platform < 0 : ["nair", "fair", "bair", "uair", "dair", "crescent"].includes(move);
    const cancel = hasFudo(o.id) && o.platform >= 0 && o.state === "crouch" &&
      (isKarasu(o.id) || aerial);
    const hpDamage = round((f.id === karasuId ? Math.round(damage * 0.5) : f.id === tokiId ? damage * 0.9 : f.id === fairyId && o.state === "hit" ? damage * 1.25 : damage) * (cancel ? 0.5 : 1));
    if (g.ruleset.cheats?.turbo && !gale && !hits[1 - i]) {
      f.left = Math.ceil(f.left / 2);
      if (f.crescent) f.invuln = f.left + 1;
    }
    const breakArmor = breakArmorActive(o);
    if (armored || breakArmor) {
      // Gale absorbs one impact. Break armor lasts through repeated hits.
      f.connected = true;
      if (armored) o.galeArmorSpent = true;
      const dealt = Math.min(breakArmor ? Math.max(0, round(o.hp - 1)) : o.hp, hpDamage);
      f.stats.dealt = round(f.stats.dealt + dealt);
      o.stats.received = round(o.stats.received + dealt);
      o.hp = round(o.hp - dealt);
      healing[i] = dealt / 2;
      f.stats.sword++;
      if (firstBlood) { g.report.neutral[i]++; g.report.roundNeutral[i]++; }
      g.report.roundDamage[i] = round(g.report.roundDamage[i] + dealt);
      emit(g, 1 - i, "armor", c.x, c.y);
      if (!breakArmor) emit(g, i, sweet ? "sweet" : "hit", c.x, c.y);
      g.stop = Math.max(g.stop, 3);
      return;
    }
    f.connected = true;
    const dealt = Math.min(o.hp, hpDamage);
    f.stats.dealt = round(f.stats.dealt + dealt);
    o.stats.received = round(o.stats.received + dealt);
    o.hp = round(o.hp - dealt);
    healing[i] = dealt / 2;
    f.stats.sword++;
    if (sweet) f.stats.sweet++;
    const weak = gale || m!.damage <= 7,
      medium = !gale && m!.damage <= 11;
    const stunBase = gale ? R.galeForce.hitstun : sweet
      ? Math.min(46, 34 + m!.damage)
      : weak
        ? 15 + Math.round(baseDamage * 0.65)
        : medium
          ? Math.min(30, 18 + baseDamage)
          : Math.min(42, 21 + baseDamage);
    const stun = Math.min(46, (move === "dair" ? stunBase + 8 : stunBase) + R.hitstunBonus);
    g.stop = Math.max(g.stop, gale ? R.galeForce.hitstop : sweet ? R.freeze.sweet : weak ? R.freeze.weak : medium ? R.freeze.normal : R.freeze.strong);
    g.report.roundDamage[i] = round(g.report.roundDamage[i] + dealt);
    const holdCrouch = cancel && !(sweet && (f.id === 0 || f.id === 2));
    let escape = false;
    if (holdCrouch) {
      // Keep crouch and buffered inputs intact through normal hitstop.
      o.vx = side * 2;
      o.vy = o.power = o.combo = 0;
      g.report.neutral[i]++;
      g.report.roundNeutral[i]++;
    } else {
      const ladder = f.id === 5 && (move === "up" || move === "uair");
      const boost = g.ruleset.cheats?.combo || 1;
      const launchScale = boost ** .01;
      const angle = ((gale ? R.galeForce.angle : m!.angle) * Math.PI) / 180;
      o.nx = Math.cos(angle) * side;
      o.ny = -Math.sin(angle);
      o.power = round(
        (gale ? R.galeForce.knockback : (move === "jab" || move === "second" ? R.launch.jab : R.launch.base + m!.damage * R.launch.scale) * mult * m!.force) *
          fighterStats(f.id).outgoingKnockback * g.ruleset.knockback * launchScale * (ladder ? (move === "up" ? 1.28 : 1.65) : 1),
      );
      o.vx = round(o.nx * o.power);
      o.vy = round(o.ny * o.power);
      o.diX = o.diY = 0;
      o.fast = false;
      o.guard = 0;
      o.drop = -1;
      escape = escapeLoop(g, o, move, side);
      o.combo = o.state === "hit" ? o.combo + 1 : 1;
      g.report.bestCombo[i] = Math.max(g.report.bestCombo[i], o.combo);
      g.report.roundBestCombo[i] = Math.max(g.report.roundBestCombo[i], o.combo);
      if (o.combo === 1) {
        g.report.neutral[i]++;
        g.report.roundNeutral[i]++;
      }
      if (o.combo === 6) f.stats.sixes++;
      if (o.combo === 10) f.stats.tens++;
      if (o.combo === 3) {
        f.stats.combos++;
      }
      if (hasGaleForce(o.id)) o.galePlantPending = false;
      state(o, "hit", gale ? stunBase : stun);
      if (gale) { o.galeLaunch = true; o.nx = o.vx = 0; }
      if (fighterConfig[f.id]?.school === "blade" && (move === "up" || move === "low")) {
        o.bladeLauncher = move;
        o.nx = o.vx = 0;
        o.ny = -1;
        o.power = round(5.55 * g.ruleset.knockback * launchScale);
        o.vy = -o.power;
        o.left = move === "low" ? 30 : 33;
      }
      o.left = Math.ceil((o.left + (ladder ? 9 : 0)) * (isKarasu(o.id) ? 1.25 : 1) * boost);
      if (f.id === hibikiId) {
        const tilt = ["forward", "low", "up"].includes(move);
        o.slowStacks = Math.min(3, (o.slowStacks || 0) + (tilt ? 1 : 0.5));
        if (tilt) o.left = Math.ceil(o.left * 1.5);
      }
    }
    if (gale) {
      f.galeHit = true;
      f.galeCancel = true;
      f.galePlantPending = f.platform < 0;
      f.airDashAvailable = true;
      f.vx = 0;
      if (f.platform >= 0) {
        // Grounded contact ends the dash immediately in the planted pose.
        f.state = "galePlant";
        f.t = 0;
        f.left = galePlantLag(g);
        f.move = "";
        f.connected = f.spent = false;
        f.vy = 0;
        f.fast = false;
        emit(g, i, "galePlant");
      } else {
        // In air, hold position through the bash animation; finishAirGale
        // creates the temporary platform at its end (or on a buffered cancel).
        f.vy = 0;
        f.fast = false;
      }
      emit(g, i, "galeHit", c.x, c.y);
    }
    else {
      if (move === "crescent" && f.crescent) {
        if (!f.crescent.rung) {
          emit(g, i, "masterComboFinish", o.x, o.y, o.combo);
          if (g.ruleset.cheats?.special) {
            f.crescent.taps = 0;
            f.sealUntil = g.tick + 38;
          }
        } else if (f.crescent.rung === 3) {
          o.nx = o.vx = 0;
          o.ny = 1;
          o.vy = o.power;
          vanish(g, i, true);
        }
      }
      if (firstBlood) emit(g, i, "firstBlood", c.x, c.y);
      emit(g, i, sweet ? "sweet" : "hit", c.x, c.y);
    }
    if (cancel && !holdCrouch) {
      o.groundedCancel = true;
      o.left = Math.ceil(o.left / 2);
      o.power = round(o.power / 2);
      o.vx = round(o.vx / 2);
      o.vy = 0;
    }
    if (!cancel && escape && o.hp > 0) {
      // Rise bypasses hitstun and launch DI. Normal air controls resume after hitstop.
      state(o, "rise");
      o.platform = o.doubleJumpAge = -1;
      o.jumps = g.ruleset.aerialJumps ? fighterStats(o.id).jumps : 0;
      o.airDashAvailable = true;
      o.short = true; // Karasu's early jump release must not cut the launch.
      o.nx = o.vx = o.combo = 0;
      o.ny = -1;
      o.power = 10.5;
      o.vy = -o.power;
      if (f.state === "attack") f.flick = 11;
      emit(g, 1 - i, "escape");
      return;
    }
    // A trade interrupts the confirm. The fourth hit still uses the normal
    // sword sweep, launch, damage, hitstop and match reporting.
    if (f.id === karasuId && o.combo === 3 && o.hp > 0 && !hits[1 - i]) {
      f.face = Math.sign(o.x - f.x) || f.face;
      strike(f, "crescent");
      f.crescent = { x: f.x, y: f.y, targetX: o.x, targetY: o.y };
      f.platform = -1;
      f.galePlantPending = f.fast = false;
      f.vx = f.vy = 0;
      f.invuln = f.left + 1;
    }
  });
  if (g.ruleset.cheats?.vampire) g.p.forEach((f,i) => {
    if (f.hp > 0 && healing[i]) f.hp = Math.min(g.ruleset.hp[i], round(f.hp + healing[i]));
  });
}
// The stage and combat clock stop at KO. Only the winner integrates motion
// at half speed, so a finishing blow can't cause another hit or ring-out.
function settleWinner(g: Game, f: Fighter) {
  if (f.platform < 0) {
    state(f, f.vy < 0 ? "rise" : "fall");
    return;
  }
  const perfect = f.hp === g.ruleset.hp[g.winner] && g.p[1 - g.winner].hp === 0;
  state(f, perfect ? "perfect" : "victory");
  if (perfect && f.id === 7) {
    const floor = g.platforms[f.platform];
    f.face = f.x < floor.x + floor.w / 2 ? 1 : -1;
  }
}

function finishRound(g: Game) {
  if (g.winner >= 0 && g.p[g.winner].hp <= 5) g.p[g.winner].stats.closeWins++;
  g.phase = "end";
  g.wait = R.end;
  g.stop = 0;
  g.p.forEach((f, i) => {
    f.combo = f.invuln = f.guard = 0;
    f.fast = false;
    if (i !== g.winner) state(f, "ko");
    else if (f.state === "land" || f.state === "galePlant") state(f, "victoryLand");
    else if (f.state !== "attack") settleWinner(g, f);
    f.blade = pose(f);
  });
}

function advanceFinish(g: Game) {
  for (const [i, f] of g.p.entries()) {
    if (i !== g.winner) {
      f.t++;
      continue;
    }
    f.previous = f.blade;
    if (f.state === "attack") {
      if (g.wait % 2 === 0) {
        f.t++;
        if (--f.left <= 0) settleWinner(g, f);
      }
    } else {
      f.t++;
      if (f.state === "victoryLand" && f.t >= 20) settleWinner(g, f);
    }
    const edge = bounds(g.stage);
    const floor = g.platforms[f.platform];
    if (floor) {
      const wind = f.state === "perfect" && f.id === 7;
      const lo = Math.max(edge.min, floor.x + 5);
      const hi = Math.min(edge.max, floor.x + floor.w - 5);
      if (wind) {
        // Accelerate with the gust and ease out just before the ledge.
        const room = Math.max(0, f.face > 0 ? hi - f.x : f.x - lo);
        f.vx = f.face * Math.min(10, f.t * .56, room * .16);
      } else f.vx *= f.state === "victoryLand" ? .68 : .93;
      f.x = round(Math.max(Math.min(f.x, lo), Math.min(Math.max(f.x, hi), f.x + f.vx * .5)));
      f.vy = 0;
    } else {
      f.x = round(Math.max(edge.min, Math.min(edge.max, f.x + f.vx * .5)));
      const y = f.y;
      f.y = round(Math.max(R.ceiling, y + f.vy * .5));
      f.vy = round(Math.min(R.fall, f.vy + R.gravity * .5));
      if (f.state === "rise" && f.vy >= 0) state(f, "fall");
      // Choose the first surface crossed, even when the stage floor is
      // stored before its raised platforms.
      for (const [j, p] of g.platforms.entries()) {
        if (j === f.drop || y > p.y || f.y < p.y || f.vy < 0 || !inside(f.x, p)) continue;
        f.y = p.y;
        f.platform = j;
      }
      if (f.platform >= 0) {
        f.vy = 0;
        state(f, "victoryLand");
      }
    }
    f.blade = pose(f);
  }
}

function roundEnd(g: Game) {
  if(g.phase==="over")return;
  if(g.ruleset.preset==="king-of-the-hill")return;
  const [a, b] = g.p;
  if (g.stage === boatStage)
    for (const [i, f] of g.p.entries()) if (f.x < -24 || f.x > 504 || f.y > 300) {
      if (g.training) {
        f.x = i ? 332 : 148;
        f.y = 207;
        f.vx = f.vy = 0;
        f.platform = i ? 3 : 1;
        f.hp = 100;
      } else f.hp = 0;
    }
  if (g.training) {
    for (const f of g.p) if (!f.hp) f.hp = 100;
    return;
  }
  if(g.suddenDeath){
    const attackers=[...new Set(g.events.filter(e=>e.type==="hit"||e.type==="sweet").map(e=>e.i))];
    if(!attackers.length)return;
    g.winner=attackers.length===1?attackers[0]:-1;
    if(g.winner!==-1)g.wins[g.winner]++;
    finishRound(g);
    return;
  }
  const hadTimer=g.timer>0;
  if (hadTimer) g.timer--;
  if (hadTimer && !g.timer && a.hp===b.hp){
    g.suddenDeath=true;
    emit(g,0,"suddenDeath");
    return;
  }
  if (!a.hp || !b.hp || (hadTimer && !g.timer)) {
    g.winner = a.hp === b.hp ? -1 : a.hp > b.hp ? 0 : 1;
    if (g.winner !== -1)
      g.report.rounds.push({ winner: g.winner, health: [a.hp, b.hp], neutral: [...g.report.roundNeutral], bestCombo: [...g.report.roundBestCombo], damage: [...g.report.roundDamage] });
    if (g.winner !== -1) g.wins[g.winner]++;
    finishRound(g);
  }
}
export function step(g: Game, a: number, b: number) {
  // Reconnects or cached in-flight snapshots from an older client can omit
  // optional platform and boss state. Normalize before frame logic.
  if (!Array.isArray(g.galePlatforms)) g.galePlatforms = [];
  if (!Number.isInteger(g.masterTeleportNext)) g.masterTeleportNext = g.clock + 180;
  if (!Number.isInteger(g.masterTeleportSequence)) g.masterTeleportSequence = 0;
  if (g.masterTeleport === undefined) g.masterTeleport = null;
  g.events = [];
  if (g.phase === "over") return;
  g.tick++;
  if (g.phase !== "fight") {
    if (--g.wait <= 0) {
      if (g.phase === "intro") g.phase = "fight";
      else if (g.wins.some((w) => w >= Math.floor(g.bestOf / 2) + 1)) g.phase = "over";
      else {
        const nextRules={...g.ruleset,seed:g.ruleset.seed+1};
        const next = create(g.p[0].id, g.p[1].id, false, g.stage, g.bestOf, g.costumes, g.report, nextRules);
        next.zenNight = g.zenNight;
        next.p.forEach((f, i) => (f.stats = g.p[i].stats));
        Object.assign(g, next, { tick: g.tick, wins: g.wins });
      }
    }
    if (g.phase === "end") advanceFinish(g);
    return;
  }
  capture(g, g.p[0], a);
  capture(g, g.p[1], b);
  if (g.stop) {
    if (!--g.stop)
      for (const f of g.p) if (f.state === "hit" && !f.t) {
        if (g.masterTeleport?.route === teleportRoute.spike) {
          f.platform = -1;
        } else direction(f, g.ruleset.cheats?.combo || 1);
      }
    return;
  }
  const before = g.p.map(({x,y,face})=>({x,y,face}));
  const old = g.p.map(hurt),
    platformsBefore = g.platforms;
  g.clock++;
  masterTeleport(g);
  g.platforms = composePlatforms(g);
  for (let i = 0; i < 2; i++) {
    if (g.ruleset.cheats?.jumps && g.ruleset.aerialJumps) g.p[i].jumps = fighterStats(g.p[i].id).jumps;
    actions(g, i);
    physics(g, i, platformsBefore);
  }
  if (!g.ruleset.cheats?.permanent && g.galePlatforms.length) {
    const baseCount = platforms(g.stage, g.clock).length;
    const stillOccupied = g.galePlatforms.filter((platform) => g.p[platform.owner].platform === baseCount + g.galePlatforms.findIndex((p) => p.owner === platform.owner));
    if (stillOccupied.length !== g.galePlatforms.length) {
      retainGalePlatforms(g, stillOccupied);
    }
  }
  separate(g);
  for (const f of g.p) {
    f.previous = f.blade;
    f.blade = pose(f);
  }
  resolve(g, old, before);
  if (!g.ruleset.cheats?.permanent && g.galePlatforms.some((platform) => ["hit", "ko"].includes(g.p[platform.owner].state))) {
    retainGalePlatforms(g, g.galePlatforms.filter(p => !["hit", "ko"].includes(g.p[p.owner].state)));
  }
  hillControl(g);
  roundEnd(g);
}
