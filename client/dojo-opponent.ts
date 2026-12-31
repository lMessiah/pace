import { K, type Game } from "../shared/api";
import { bot, clockOpponent } from "../shared/cpu";
import type { DojoChallenge } from "./dojo";

/** Fixed drills use the same legal, observation-based CPU controller as duels.
 * A fresh seed on each attempt varies its footwork and timing without reading
 * future player inputs. The Anvil remains a dedicated infinite-guard target. */
export function createDojoOpponent(challenge: DojoChallenge, difficulty: number, seed: number) {
  if (challenge.id === "fairy") {
    const cpu = fairyOpponent(seed, true);
    return (g: Game) => cpu(g, 1);
  }
  if (challenge.id === "anvil") return (_game: Game) => K.shield;
  if (challenge.category === "Precision" || challenge.id === "string") {
    let remaining = 0, direction = K.left as number;
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    return (game: Game) => {
      const f = game.p[1];
      if (game.stop || f.state === "hit") return 0;
      if (--remaining <= 0 || (direction === K.left ? f.x < 60 : f.x > 420)) {
        direction = f.x < 85 ? K.right : f.x > 395 ? K.left : random() < .5 ? K.left : K.right;
        remaining = 7 + Math.floor(random() * 26);
        return direction | (random() < .77 ? K.dash : 0);
      }
      return direction;
    };
  }
  const control = challenge.id === "clock" ? clockOpponent(seed) : bot(challenge.kind === "duel" ? difficulty : 2, seed);
  return (game: Game) => control(game, 1);
}

export function fairyOpponent(seed: number, trial = false) {
  const defend = bot(3, seed);
  function decide(g: Game, i: number): number {
    const f = g.p[i], o = g.p[1-i];
    if (g.phase !== "fight" || g.stop) return 0;
    const dx = o.x-f.x, gap = Math.abs(dx), height = f.y-o.y;
    const toward = dx > 0 ? K.right : K.left;
    const lead = dx - f.vx * 5;
    const steer = Math.abs(lead) < 4 ? 0 : lead > 0 ? K.right : K.left;
    const air = f.platform < 0;
    if (f.state === "hit" || f.state === "paralyzed") return defend(g,i);
    if (o.state === "hit") {
      if (f.connected && o.combo < 6) {
        if (!air) return steer | K.jump;
        if (trial && height > 36 && f.jumps) return steer | K.jump;
        return steer | K.up | K.attack;
      }
      if (f.state === "squat") return steer | K.jump;
      if (air && f.state !== "attack" && f.doubleJumpAge < 0 && height < 55)
        return steer | K.up | K.attack;
      if (air && f.doubleJumpAge >= 3) return steer | K.up | K.attack;
      return steer;
    }
    if (f.state === "attack") return air ? steer : 0;
    if (trial && o.state === "attack" && gap < 45 && Math.abs(height) < 38 && o.t < 7)
      return K.shield;
    if (trial && !air && f.platform > 0 && height < -35) return K.down;
    if (air) {
      // Pursue high targets instead of hovering below the side platforms.
      if (trial && height > 40 && f.jumps && f.vy >= 0) return steer | K.jump;
      if (trial && f.floatFrames && height < -32) return steer | K.down;
      if (f.floatFrames === undefined && f.t >= 3)
        return steer | (f.floatWindow ? K.up : K.down);
      if (gap < 36 && height > -29 && height < 34)
        return (height > 6 ? K.up : 0) | K.attack;
      if (gap > 60) return toward;
      return (Math.floor(g.clock / 12) % 2 ? K.left : K.right);
    }
    if (!trial && o.state === "attack" && gap < 45 && o.t < 6) return K.shield;
    if (gap < 30 && f.state !== "run" && f.state !== "dash")
      return K.up | K.attack;
    if (gap < 95) return toward | K.jump;
    if (trial && gap > 115 && f.state === "walk") return toward | K.dash;
    return toward;
  };
  return (g: Game, i: number) => decide(g, i) | K.dashKeyOnly;
}
