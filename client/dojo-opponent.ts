import { K, type Game } from "../shared/api";
import { bot } from "../shared/cpu";
import type { DojoChallenge } from "./dojo";

/** Fixed drills use the same legal, observation-based CPU controller as duels.
 * A fresh seed on each attempt varies its footwork and timing without reading
 * future player inputs. The Anvil remains a dedicated infinite-guard target. */
export function createDojoOpponent(challenge: DojoChallenge, difficulty: number, seed: number) {
  if (challenge.id === "anvil") return (_game: Game) => K.shield;
  const control = bot(challenge.kind === "duel" ? difficulty : 2, seed);
  return (game: Game) => control(game, 1);
}
