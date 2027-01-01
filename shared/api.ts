export const K = {
  left: 1,
  right: 2,
  up: 4,
  down: 8,
  jump: 16,
  attack: 32,
  shield: 64,
  dash: 128,
  dashKeyOnly: 256,
  floatDouble: 512, floatHold: 1024,
};
export type Point = { x: number; y: number };
export type Blade = { hand: Point; tip: Point; active: boolean };
export type Fighter = Point & {
  id: number;
  vx: number;
  vy: number;
  face: number;
  slowStacks?: number;
  slowPhase?: number;
  electric?: number;
  recoil?: boolean;
  floatQueued?: boolean;
  jumpWindow?: number;
  jumpHeld?: number;
  hp: number;
  shield: number;
  broken: number;
  state: string;
  t: number;
  left: number;
  combo: number;
  wallLows?: number;
  loopPressure?: number;
  consecutiveLows?: number;
  bladeLauncher?: "up" | "low";
  groundedCancel?: boolean;
  galeLaunch?: boolean;
  flick?: number;
  platform: number;
  jumps: number;
  swordScale?: number;
  floatWindow?: number;
  // Undefined until used, zero once exhausted for this airtime.
  floatFrames?: number;
  doubleJumpAge: number;
  fast: boolean;
  move: string;
  sealUntil?: number;
  crescent?: { taps?: number; rung?: number; liftFrom?: number; x: number; y: number; targetX: number; targetY: number };
  blade: Blade;
  previous: Blade;
  stats: Record<string, number>;
  maxShield:number;regen:number;guard:number;duck:boolean;tilt:number;connected:boolean;invuln:number;
nx:number;ny:number;diX:number;diY:number;power:number;prev:number;edge:number;
lastL:number;lastR:number;dash:number;jump:number;attack:number;aim:number;tech:number;
drop:number;short:boolean;bufferShield:number;zone:number;spent:boolean;
wind:number;guardExit:number;
  galeCharges:number;galeArmorSpent:boolean;galeHit:boolean;galeCancel:boolean;airDashAvailable:boolean;
  galePlantPending:boolean;
  infiniteGuard?: boolean;
};
export type Game = {
  tick: number;
  phase: "intro" | "fight" | "end" | "over";
  timer: number;
  wait: number;
  wins: number[];
  winner: number;
  bestOf: 1 | 3 | 5;
  costumes: number[];
  report: MatchReport;
  p: Fighter[];
  stage: number;
  platforms: { x: number; y: number; w: number; owner?: number; kind?: "gale" }[];
  galePlatforms: { owner: number; x: number; y: number; w: number }[];
  masterTeleportNext: number;
  masterTeleportSequence: number;
  masterTeleport: null | {
    owner: number;
    timer: number;
    route: number;
    x: number;
    y: number;
    platform: number;
  };
  events: { type: string; i: number; x: number; y: number; value?: number }[];
  training: boolean;
  stop: number;infiniteGale?:boolean;
  clock:number;infiniteShield?:boolean;
  ruleset: MatchRules;
  hillPoints: [number, number];
  suddenDeath: boolean;
  zenNight?: boolean;
};
export type RoundReport = {
  winner: number;
  health: number[];
  neutral: number[];
  bestCombo: number[];
  damage: number[];
};
export type MatchReport = {
  bestOf: 1 | 3 | 5;
  neutral: number[];
  bestCombo: number[];
  rounds: RoundReport[];
  roundNeutral: number[];
  roundBestCombo: number[];
  roundDamage: number[];
};
export type RulesetId = "standard" | "one-cut" | "blitz" | "endurance" | "iron-duel" | "mirror" | "king-of-the-hill" | "classic" | "random-duel" | "custom";
export const cheatAccount = (name?: string) => ["targical_j", "dev_n"].includes(name?.toLowerCase() ?? "");
export type MatchRules = {
  cheats?: {
    permanent: boolean;
    combo: number;
    gravity: number;
    jumps: boolean;
    vampire: boolean;
    glass: boolean;
    turbo: boolean;
    stretch?: number;
    special?: boolean;
  };
  preset: RulesetId;
  hp: [number, number];
  timer: number;
  bestOf: 1 | 3 | 5;
  shield: boolean;
  airShield: boolean;
  aerialJumps: boolean;
  airDashing: boolean;
  damage: number;
  knockback: number;
  randomFighters: boolean;
  randomStage: boolean;
  seed: number;
};
export const standardRules: MatchRules = {
  preset: "standard", hp: [100, 100], timer: 5400, bestOf: 3,
  shield: true, airShield: true, aerialJumps: true, airDashing: true,
  damage: 1, knockback: 1, randomFighters: false, randomStage: false, seed: 1,
};
