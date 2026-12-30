import { step } from "./sim";
import { K, type Game } from "./api";

// Protocol 19 replaces boss platform state with deterministic teleport state
// and adds authoritative Grandmaster combo-finish effects.
export const protocol = 24;
export const buildId = "pace-1.4.0-mixed-escape";
const validMask = Object.values(K).reduce((a, b) => a | b, 0);
export const rollbackWindow = 8;

export type Packet = { frame: number; seq: number; mask: number };
export type Snapshot = {
  game: Game;
  held: number[];
  pending: Packet[][];
  match: number;
  rollbackCount: number;
  lastRollback: number;
  maxRollback: number;
};
export const lead = 8,
  horizon = 16;

// One immutable input per seat and simulation frame. Hold last on loss.
export class Timeline {
  held = [0, 0];
  pending = [new Map<number, Packet>(), new Map<number, Packet>()];
  applied = [new Map<number, Packet>(), new Map<number, Packet>()];
  history = new Map<number, { game: Game; held: number[] }>();
  sequence = [-1, -1];
  committed = [-1, -1];
  rollbackCount = 0;
  lastRollback = 0;
  maxRollback = 0;
  constructor(
    public game: Game,
    public match: number,
  ) {}
  enqueue(i: number, p: Packet) {
    if (
      !Number.isSafeInteger(p.seq) ||
      p.seq <= this.sequence[i] ||
      p.frame <= this.committed[i] ||
      !Number.isInteger(p.frame) ||
      p.frame < 1 ||
      p.frame <= this.game.tick - rollbackWindow ||
      p.frame > this.game.tick + horizon ||
      !Number.isInteger(p.mask) ||
      p.mask < 0 ||
      p.mask > validMask ||
      (p.mask & ~validMask) !== 0 ||
      this.pending[i].has(p.frame) ||
      this.applied[i].has(p.frame)
    )
      return false;
    this.committed[i] = p.frame;
    this.sequence[i] = p.seq;
    const packet = { frame: p.frame, seq: p.seq, mask: p.mask };
    if (p.frame <= this.game.tick) {
      this.applied[i].set(p.frame, packet);
      this.rollback(p.frame);
    } else this.pending[i].set(p.frame, packet);
    return true;
  }
  advance() {
    const frame = this.game.tick + 1;
    this.history.set(this.game.tick, {
      game: structuredClone(this.game),
      held: this.held.slice(),
    });
    for (const i of [0, 1]) {
      const p = this.pending[i].get(frame);
      if (p) {
        this.held[i] = p.mask;
        this.applied[i].set(frame, p);
      }
      this.pending[i].delete(frame);
    }
    step(this.game, this.held[0], this.held[1]);
    this.prune();
  }
  private rollback(frame: number) {
    const base = this.history.get(frame - 1);
    if (!base) return;
    const end = this.game.tick;
    const depth = end - frame + 1;
    this.game = structuredClone(base.game);
    this.held = base.held.slice();
    for (let at = frame; at <= end; at++) {
      this.history.set(at - 1, {
        game: structuredClone(this.game),
        held: this.held.slice(),
      });
      for (const i of [0, 1]) {
        const p = this.applied[i].get(at) ?? this.pending[i].get(at);
        if (p) {
          this.held[i] = p.mask;
          this.pending[i].delete(at);
          this.applied[i].set(at, p);
        }
      }
      step(this.game, this.held[0], this.held[1]);
    }
    this.rollbackCount++;
    this.lastRollback = depth;
    this.maxRollback = Math.max(this.maxRollback, depth);
    this.prune();
  }
  private prune() {
    const oldest = this.game.tick - rollbackWindow;
    for (const tick of this.history.keys())
      if (tick < oldest - 1) this.history.delete(tick);
    for (const i of [0, 1])
      for (const frame of this.applied[i].keys())
        if (frame < oldest) this.applied[i].delete(frame);
  }
  snapshot(viewer?: number): Snapshot {
    return {
      match: this.match,
      game: this.game,
      held: this.held,
      rollbackCount: this.rollbackCount,
      lastRollback: this.lastRollback,
      maxRollback: this.maxRollback,
      pending: this.pending.map((q, i) =>
        [...q.values()].filter(
          (p) =>
            viewer === undefined ||
            i === viewer ||
            p.frame <= this.committed[viewer],
        ),
      ),
    };
  }
}

// Rebuild from every authoritative checkpoint. Retain in-flight local inputs.
export function reconcile(
  s: Snapshot,
  i: number,
  history: Packet[],
  target: number,
) {
  const t = new Timeline(s.game, s.match);
  t.held = s.held;
  t.rollbackCount = s.rollbackCount || 0;
  t.lastRollback = s.lastRollback || 0;
  t.maxRollback = s.maxRollback || 0;
  s.pending.forEach((list, j) => list.forEach((p) => t.enqueue(j, p)));
  history.forEach((p) => t.enqueue(i, p));
  const end = Math.min(t.game.tick + horizon, target);
  for (let n = t.game.tick; n < end && t.game.phase !== "over"; n++)
    t.advance();
  return t;
}
