import { K, type Game } from "../shared/api";
import { bot, clockOpponent } from "../shared/cpu";
import type { DojoChallenge } from "./dojo";

/** Fixed drills use the same legal, observation-based CPU controller as duels.
 * A fresh seed on each attempt varies its footwork and timing without reading
 * future player inputs. The Anvil remains a dedicated infinite-guard target. */
export function createDojoOpponent(challenge: DojoChallenge, difficulty: number, seed: number) {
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
