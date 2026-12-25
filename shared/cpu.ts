import { K, type Game } from "./api.ts";
export const styles = [
  "Rush",
  "Guard",
  "Lance",
  "Grab",
  "Archer",
  "Balanced",
  "Counter",
  "Mash",
];
export function bot(level = 1, style = 5, seed = 873) {
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const delay = [21, 14, 9, 6][level];
  const observe = (g: Game, i: number) => {
    const f = g.p[i],
      o = g.p[1 - i];
    return {
      x: o.x,
      state: o.state,
      charge: o.charge,
      left: o.left,
      hp: o.hp,
      shield: o.shield,
      arrow: g.arrows
        .filter((a) => a.owner !== i && (f.x - a.x) * a.v > 0)
        .map((a) => ({ ...a }))[0],
      clank: f.state === "clank",
      hurt: f.state === "hit",
    };
  };
  const history: ReturnType<typeof observe>[] = [];
  let wait = 0,
    held = 0,
    charge = 0,
    guards = 0,
    prevX = 0,
    dash = 0,
    dir = 0,
    last = "",
    aggression = 0;
  return (g: Game, i: number): number => {
    if (g.phase !== "fight") {
      history.length = 0;
      wait = held = dash = 0;
      return 0;
    }
    history.push(observe(g, i));
    if (history.length <= delay) return 0;
    const o = history.shift()!,
      f = g.p[i],
      d = Math.abs(o.x - f.x),
      toward = f.x < o.x ? K.right : K.left,
      back = 3 - toward;
    const corner = toward === 2 ? f.x < 75 : f.x > 405;
    const approach = Math.sign(f.x - o.x) * (o.x - prevX);
    prevX = o.x;
    const guarding = o.state === "shield" || o.state === "raise",
      attacking = ["sword", "spear", "hook"].includes(o.state);
    guards = guards * 0.98 + Number(guarding) * 0.02;
    aggression = aggression * 0.97 + Number(attacking) * 0.03;
    const fresh = o.state !== last;
    last = o.state;
    const precise = random() > [0.65, 0.35, 0.17, 0.06][level];
    if (o.clank && f.state === "clank")
      return precise && !(f.prev & 16) ? 16 : 0;
    if (o.hurt && corner && precise && !(f.prev & 8)) return 8;
    if (f.state === "bow") return f.charge < charge ? 128 : 0;
    // Read the draw. Backstep to make a reaction catch possible, or rush inside.
    if (o.state === "bow" && d > 75 && precise && style !== 4 && style !== 7) {
      if (d < 112 && o.charge < 18) return toward | 4;
      if (d < 195 && !corner) return back | 4;
      return 0;
    }
    if (dash) {
      dash--;
      return dash ? 0 : dir;
    }
    if (
      f.state === "sword" &&
      f.connected &&
      f.combo < 3 &&
      f.t >= 8 + delay / 3
    )
      return toward | (f.prev & 16 ? 0 : 16);
    if (o.arrow && precise) {
      const flight =
        (Math.abs(f.x - o.arrow.x) - 26) / Math.abs(o.arrow.v) - delay;
      if (flight > 10) return 0;
      if (flight >= 4 && !(f.prev & 64)) return 64;
    }
    if (--wait > 0 && !(fresh && attacking && precise)) return held;
    wait = 3 + Math.floor(random() * delay * 0.8);
    held = 0;
    const hold = (mask: number, n = wait) => {
      wait = n;
      return (held = mask);
    };
    if (style === 7) {
      held = toward;
      wait = 3;
      return toward | [16, 32, 64, 8, 128][Math.floor(random() * 5)];
    }
    if (!precise && random() < 0.45)
      return hold(random() < 0.5 ? back : 0, delay);
    if (corner && d < 45 && random() < 0.32) {
      dir = toward;
      dash = 2;
      return dir;
    }
    const punish = attacking && o.left < 21 && o.left > delay;
    if (
      precise &&
      attacking &&
      !punish &&
      o.state !== "hook" &&
      d < 55 &&
      f.shield > 17 &&
      random() < (style === 6 ? 0.87 : 0.5)
    )
      return hold(8, 9);
    if (
      d < 48 &&
      (guarding || guards > 0.32 || (style === 3 && random() < 0.75))
    )
      return 64;
    if (
      precise &&
      style !== 2 &&
      d > 38 &&
      d < 68 &&
      aggression > 0.28 &&
      !guarding &&
      !attacking &&
      random() < 0.45
    ) {
      dir = toward;
      dash = 2;
      return dir;
    }
    if (d < 58 && style === 1 && f.shield > 24 && !punish && random() < 0.68)
      return hold(8, 12);
    if (guarding && o.shield < 18 && d < 60) return 32;
    if (d < 34 || (d < 44 && style === 0)) return toward | 16;
    if (
      d < 61 &&
      (punish || o.state === "hook" || style === 2 || random() < 0.63)
    )
      return 32;
    const lead = f.hp > o.hp && g.timer < 900;
    if (
      !o.arrow &&
      d > 82 &&
      f.ammo &&
      (style === 4 || random() < (lead ? 0.45 : 0.17) + guards)
    ) {
      charge = Math.min(60, Math.floor((d - 50) * 0.52 + random() * 15));
      return 128;
    }
    if (
      !corner &&
      d < 82 &&
      (lead || style === 6 || (approach > 0 && aggression > 0.2)) &&
      random() < 0.55
    )
      return hold(back | 4, 7);
    if (d < 70 && random() < 0.12) return hold(back, 6);
    return hold(toward | (d > 80 || style === 0 ? 4 : 0));
  };
}
