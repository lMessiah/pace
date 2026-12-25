export const K = {
  left: 1,
  right: 2,
  sprint: 4,
  shield: 8,
  sword: 16,
  spear: 32,
  hook: 64,
  bow: 128,
};
export type Fighter = {
  id: number;
  x: number;
  face: number;
  hp: number;
  shield: number;
  maxShield: number;
  broken: number;
  ammo: number;
  state: string;
  t: number;
  left: number;
  combo: number;
  charge: number;
  stats: Record<string, number>;
  [k: string]: any;
};
export type Game = {
  tick: number;
  phase: "intro" | "fight" | "end" | "over";
  timer: number;
  wait: number;
  wins: number[];
  winner: number;
  p: Fighter[];
  arrows: { x: number; v: number; owner: number; damage: number }[];
  events: { type: string; i: number; x: number }[];
  training: boolean;
  [k: string]: any;
};
// shared/sim.ts exports create(a:number,b:number,training=false):Game, step(g:Game,a:number,b:number):void, roster=[{name,speed,shield,power}] in percent (100). state idle walk sprint dash recover shield raise release sword spear hook bow fire hit clank catch tech ko victory. t elapsed, left remaining frames. timer frames, sudden death 0. x 40..440.
