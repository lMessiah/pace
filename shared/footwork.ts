import { K, type Game } from "./api";
import { fighterStats, jumpSquat, rules } from "./sim";
import { boatStage, bounds } from "./stage";

type Route = "perch" | "wait" | "hop" | "check" | "dash" | "dance";
type Read = { dx: number; dy: number; closing: boolean; punish: boolean; pressure: number; hp: number };

// Short neutral commitments. All opponent data comes from the CPU's delayed
// observation. Returning undefined hands control back to the combat policy.
export function footwork(level: number, seed: number) {
  const expert = level === 3;
  const random = () =>
    (seed = (Math.imul(seed, 22695477) + 1) >>> 0) / 4294967296;
  let next = 0, start = 0, duration = 0, target = -1;
  let route: Route | undefined, previous: Route | undefined;
  let out = 0, back = 0, landed = -100;
  function reset() {
    route = previous = undefined;
    next = 0;
    landed = -100;
  }
  function move(g: Game, i: number, read: Read, busy: boolean) {
    const f = g.p[i], { dx, dy, closing, punish, pressure } = read;
    const d = Math.abs(dx), height = Math.abs(dy);
    const floor = g.platforms[f.platform], edge = bounds(g.stage);
    const forward = dx > 0 ? K.right : K.left, away = 3 - forward;
    const mobile = ["idle", "walk", "run", "crouch"].includes(f.state);
    const air = f.platform < 0;
    if (f.state === "land") landed = g.tick;
    const recentLanding = g.tick - landed < 9;
    const urgent = g.ruleset.preset === "king-of-the-hill" ||
      (g.timer > 0 && g.timer < 480 && f.hp < read.hp);
    const retreatHop = route === "hop" && out === away && g.tick - start < 13;
    if (busy || urgent || (d < 43 && height < 36 && route && !retreatHop) ||
        (punish && d < 83 && height < 52) ||
        (!mobile && !["land", "rise", "fall", "squat", "dash"].includes(f.state))) {
      route = undefined;
      return;
    }
    const raised = f.platform > 0 && g.stage !== boatStage;
    if (!route && mobile && floor && g.tick >= next && !(f.prev & K.jump)) {
      if (d > 235 || dy > 65 || (f.id === 7 && d <= 70 && !raised)) return;
      if (d < 29 || (d < 50 && !raised && !recentLanding && !closing)) return;
      const stats = fighterStats(f.id);
      const wind = stats.school === "wind";
      const defensive = stats.school === "mountain" || f.id === 0;
      const room = away === K.left ? f.x - Math.max(edge.min, floor.x) :
        Math.min(edge.max, floor.x + floor.w) - f.x;
      // Let the fighter approach between tricks, including after a missed roll.
      next = g.tick + (expert ? 15 : 36);
      if (random() > (expert ? .92 : .41)) return;
      const choices: { kind: Route; weight: number; platform: number }[] = [];
      const add = (kind: Route, weight: number, platform = -1) =>
        choices.push({ kind, weight: weight * (previous === kind ? .25 : 1), platform });
      if (g.stage !== boatStage && d >= 48) {
        const heightLimit = rules.full ** 2 * stats.jumpHeight / (2 * rules.gravity);
        const reachable = g.platforms.flatMap((p, index) => {
          const rise = f.y - p.y, delta = p.x + p.w / 2 - f.x;
          if (p.kind === "gale" || rise < 12 || rise > heightLimit ||
              Math.abs(delta) > p.w / 2 + 53 || Math.abs(delta - dx) > d + 45) return [];
          return [{ index, cost: Math.abs(delta) + .65 * Math.abs(delta - dx) + random() * 55 }];
        }).sort((a, b) => a.cost - b.cost);
        if (reachable.length) add("perch", wind ? 10 : 8, reachable[0].index);
      }
      if (raised || (d > 63 && d < 145)) add("wait", raised ? 9 : defensive ? 3 : 1);
      if (room > 37 && d < 131) {
        add("hop", wind || closing || recentLanding ? 6 : 3);
        if (d > 52) add("check", defensive || pressure > .2 ? 4 : 2);
        if (room > 50 && (d > 90 || recentLanding) && !raised && g.stage !== boatStage)
          add("dance", expert ? (wind ? 7 : 5) : 2);
        if (room > 66 && d < 105) add("dash", f.id === 7 ? 6 : 1);
      }
      if (!choices.length) return;
      let roll = random() * choices.reduce((sum, c) => sum + c.weight, 0);
      const pick = choices.find(c => (roll -= c.weight) <= 0)!;
      route = previous = pick.kind;
      target = pick.platform;
      start = g.tick;
      next = start + (expert ? 39 : 84) + Math.floor(random() * 32);
      duration = 12 + Math.floor(random() * (expert ? 18 : 9));
      out = route === "dash" || d < 60 || random() < (closing || defensive ? .76 : .46) ? away : forward;
      back = 3 - out;
    }
    const t = g.tick - start;
    if (route === "perch") {
      const p = g.platforms[target];
      if (!p || t > 58) { route = undefined; return; }
      if (f.platform === target) {
        route = "wait";
        start = g.tick;
        next = Math.max(next, start + duration + 23);
        return 0;
      }
      // Brake before the platform center, tracking moving ledges each frame.
      const offset = p.x + p.w / 2 - f.x - f.vx * 5;
      let steer = Math.abs(offset) < 7 ? 0 : offset > 0 ? K.right : K.left;
      // Fine adjustments near the apex must not double-tap into an air dash.
      const lastTap = steer === K.left ? f.lastL : f.lastR;
      if (!(f.prev & steer) && g.tick - lastTap <= rules.tap) steer = 0;
      if (t <= jumpSquat(f.id)) return K.jump | steer;
      if (air) return steer;
    } else if (route === "wait") {
      if (floor && t < duration && !(closing && d < 64 && height < 42)) return 0;
      // Threaten a drop, then either hop over the approach or run back in.
      // End the route here so a second wait cannot chain into this one.
      route = undefined;
      next = Math.max(next, g.tick + 26);
      if (raised && mobile && d > 48) {
        if (d < 85 && random() < .45) return forward | K.jump;
        if (d > 92 && floor.w > 55) return forward | K.dash;
      }
      if (!raised && mobile && d > 71 && !closing) return forward | K.dash;
    } else if (route === "hop") {
      if (!t) return out | K.jump;
      if (t < 12) return out;
      // Reverse early enough for the second half of the arc to travel back.
      if (t < 31 && air) return back;
      // Land from a retreat into a second hop toward the opponent.
      if (expert && out === away && d > 56 && t < 44) {
        if (air || f.state === "land") return forward;
        if (mobile) {
          route = undefined;
          next = g.tick + 36;
          return forward | K.jump;
        }
      }
    } else if (route === "check") {
      if (t < 5) return out;
      if (t < 9) return 0;
      if (t < 16) return back;
      if (t === 16 && mobile && d > 58 && random() < .6) {
        route = undefined;
        return forward | K.jump;
      }
    } else if (route === "dance") {
      // Reverse before the dash reaches full distance, then vary which
      // direction leads into the hop. The opponent can still call the bluff.
      const beat = duration % 3 + 4;
      const leg = Math.floor(t / beat);
      const dir = leg % 2 ? back : out;
      if (leg < (expert ? 4 : 2)) return dir | (t === 0 ? K.dash : 0);
      route = undefined;
      if (d > 48 && random() < .65) return forward | K.jump;
    } else if (route === "dash") {
      if (!t) return out | K.dash;
      if (t < 6) return out;
      if (t === 6) return back | K.jump;
      if (t < 14) return back;
    }
    route = undefined;
  }
  return { move, reset };
}
