import { step } from "./sim";
import type { Game } from "./api";

export type Packet = { frame: number; seq: number; mask: number };
export type Snapshot = {
  game: Game;
  held: number[];
  pending: Packet[][];
  match: number;
};
export const lead = 8,
  horizon = 16;

// One immutable input per seat and simulation frame. Hold last on loss.
export class Timeline {
  held = [0, 0];
  pending = [new Map<number, Packet>(), new Map<number, Packet>()];
  sequence = [-1, -1];
  committed = [-1, -1];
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
      p.frame <= this.game.tick ||
      p.frame > this.game.tick + horizon ||
      !Number.isInteger(p.mask) ||
      p.mask < 0 ||
      p.mask > 255 ||
      this.pending[i].has(p.frame)
    )
      return false;
    this.committed[i] = p.frame;
    this.sequence[i] = p.seq;
    this.pending[i].set(p.frame, { frame: p.frame, seq: p.seq, mask: p.mask });
    return true;
  }
  advance() {
    const frame = this.game.tick + 1;
    for (const i of [0, 1]) {
      const p = this.pending[i].get(frame);
      if (p) this.held[i] = p.mask;
      this.pending[i].delete(frame);
    }
    step(this.game, this.held[0], this.held[1]);
  }
  snapshot(viewer?: number): Snapshot {
    return {
      match: this.match,
      game: this.game,
      held: this.held,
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
  s.pending.forEach((list, j) => list.forEach((p) => t.enqueue(j, p)));
  history.forEach((p) => t.enqueue(i, p));
  const end = Math.min(t.game.tick + horizon, target);
  for (let n = t.game.tick; n < end && t.game.phase !== "over"; n++)
    t.advance();
  return t;
}
