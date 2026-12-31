import { K, type Game } from "../shared/api";

const actionable = (state: string) =>
  ["walk", "run", "idle", "dash", "rise", "fall", "crouch"].includes(state);

/** Legal, deterministic shield dummy. It waits out blockstun, drops guard,
 * buffers the chosen move through shield release, then guards again. */
export class ShieldPunisherDummy {
  private phase: "guard" | "stun" | "release" | "jump" | "attack" = "guard";

  reset() {
    this.phase = "guard";
  }

  input(game: Game, selection: number) {
    const dummy = game.p[1];
    if (game.events.some((event) => event.i === 1 && event.type === "block"))
      this.phase = "stun";

    if (this.phase === "guard") return K.shield;

    if (this.phase === "stun") {
      if (dummy.state === "shield" && dummy.guard > 0) return K.shield;
      if (dummy.state === "hit") return 0;
      this.phase = "release";
      return 0;
    }

    if (this.phase === "release") {
      if (dummy.state === "shield") return dummy.guard > 0 ? K.shield : 0;
      if (dummy.state === "hit") return 0;
      if (dummy.state === "release" && dummy.left > 1) return 0;
      if (!actionable(dummy.state) && dummy.state !== "release") return 0;
      if (selection >= 4) {
        this.phase = "jump";
        return K.jump;
      }
      this.phase = "attack";
      return this.attackInput(dummy.face, selection);
    }

    if (this.phase === "jump") {
      if (dummy.state === "hit") {
        this.phase = "guard";
        return 0;
      }
      if (dummy.state === "squat" || dummy.state === "release") return K.jump;
      if (dummy.state === "rise" || dummy.state === "fall") {
        this.phase = "attack";
        return this.attackInput(dummy.face, selection);
      }
      return K.jump;
    }

    if (dummy.state === "attack" || dummy.state === "hit")
      return 0;
    if (!actionable(dummy.state)) return 0;
    this.phase = "guard";
    return K.shield;
  }

  private attackInput(face: number, selection: number) {
    const toward = face > 0 ? K.right : K.left;
    const away = face > 0 ? K.left : K.right;
    const aim = [0, toward, K.up, K.down, 0, toward, away, K.up, K.down][selection] ?? 0;
    return K.attack | aim;
  }
}

// Read the simulation's combo once per contact, even when a hit emits several effects.
const hitEvents = new Set(["hit", "sweet", "galeHit"]);
export function trainingContact(g: Game) {
  const [player, dummy] = g.p;
  const hit = g.events.some(e => e.i === 0 && hitEvents.has(e.type));
  if (!g.events.some(e => hitEvents.has(e.type) || e.type === "block" || e.type === "galeBlock")) return;
  return {
    advantage: (dummy.guard || dummy.left) - (player.guard || player.left),
    combo: hit ? dummy.combo : undefined,
    damage: player.stats.dealt,
  };
}
