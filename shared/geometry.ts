import type { Blade, Fighter, Point } from "./api";

export const bladeRadius = 1.5;
export const shieldRadius = 20;
export const bladeLength = 29;
type Circle = Point & { r: number };
export const round = (n: number) => Math.round(n * 1000) / 1000;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
function attack(
  startup: number,
  active: number,
  recovery: number,
  damage: number,
  angle: number,
  lag: number,
  from: number,
  to: number,
  force = 1,
) {
  return { startup, active, recovery, damage, angle, lag, from, to, force };
}
// from and to are local screen-space blade angles, positive clockwise.
// angle is launch elevation, positive upward and relative to hit side.
export const moves: Record<string, ReturnType<typeof attack>> = {
  crescent: attack(5, 1, 6, 12, 49, 0, 170, 90, 1.1),
  jab: attack(4, 3, 9, 5, 24, 0, -38, 30, 1.04),
  second: attack(4, 3, 10, 5, 24, 0, 30, -40, 1.04),
  third: attack(6, 4, 17, 9, 39, 0, -74, 28, 1.04),
  forward: attack(8, 4, 15, 13, 45, 0, -72, 42, 1.2),
  up: attack(7, 6, 16, 9, 87, 0, 8, -148, 1.62),
  low: attack(3, 3, 9, 7, 20, 0, -8, 14, 1.04),
  rush: attack(8, 6, 21, 12, 50, 0, 24, -58, 1.05),
  nair: attack(3, 8, 14, 8, 45, 6, -112, 248, 1.04),
  fair: attack(4, 5, 17, 10, 50, 7, -73, 63, 1.05),
  bair: attack(5, 4, 19, 13, 30, 9, -120, -220, 1.05),
  // The broader 180° sweep is authored here so the drawn blade and swept
  // collision use the same pose endpoints throughout the whole arc.
  uair: attack(4, 6, 15, 9, 87, 7, -8, -188, 1.02),
  dair: attack(7, 5, 22, 14, 82, 8, 53, 124, 0.75),
};
export function crescentPosition(arc: NonNullable<Fighter["crescent"]>, t: number) {
  const cut = moves.crescent;
  const phase = Math.PI * t / (cut.startup + cut.active + cut.recovery);
  const reach = Math.sin(phase);
  // Bow out on the ascent and through on the descent. The lateral offset
  // vanishes at impact, even for point-blank confirms.
  const bend = Math.sin(phase * 2);
  const side = Math.sign(arc.targetX - arc.x) || 1;
  return {
    x: round(arc.x + (arc.targetX - arc.x) * reach - side * 11 * bend),
    y: round(arc.y + (arc.targetY - arc.y - 23) * reach - 7 * bend),
  };
}
// Local sword-hand coordinates and body offsets for the post-KO pixel rig.
export function finishPose(id: number, t: number, landing: boolean) {
  const ease = (start: number, length: number) => {
    const k = Math.min(1, Math.max(0, (t - start) / length));
    return k * k * (3 - 2 * k);
  };
  const pose = (lean: number, dip: number, x: number, y: number, angle: number, height = 0) =>
    ({ lean, dip, x, y, angle, height });
  if (landing) {
    const brace = 1 - ease(12, 8);
    const sink = brace * (7 + 3 * Math.sin(Math.min(t, 8) * Math.PI / 8));
    return pose(9 * brace, sink, -8 * brace, -17 + sink, -165 + 18 * brace);
  }
  const lift = ease(0, 15), settle = ease(15, 17), breath = Math.sin(t * .12);
  switch (id) {
    case 0: { // Rei lifts the point, then drives it into the ground.
      const plant = ease(13, 8);
      return pose(5 * plant, 3 * plant, 8 + 6 * lift, -18 - 15 * lift + 6 * plant, -33 + 123 * lift);
    }
    case 1: // Aki raises a circular ward.
      return pose(-2 * lift, breath, 8 + 5 * lift, -18 - 3 * lift, -33 - 57 * lift);
    case 2: // Ren rolls the sword around the wrist, then rests it on the shoulder.
      return pose(-3 * settle, 2 * Math.sin(t * .22) * (1 - settle), 9 - 13 * settle, -18 - 3 * lift, -33 - 516 * ease(0, 32));
    case 3: // Kaede cuts through falling leaves.
      return pose(7 * settle, 4 * settle, 8 + 7 * settle, -18 - 9 * lift + 13 * settle, -33 - 107 * lift + 156 * settle);
    case 4: // Nami traces the crest of a wave.
      return pose(3 * breath, 2 + 2 * breath, 9 + 3 * breath, -17 + 3 * breath, -28 + 32 * breath);
    case 5: // Tsubame points skyward.
      return pose(-3 * lift, -2 * lift, 8 + 4 * lift, -18 - 11 * lift, -33 - 31 * lift + 4 * breath);
    case 6: { // Daigo bows with the sword swept behind his back.
      const bow = ease(8, 24) - ease(59, 24);
      return pose(10 * bow, 7 * bow, 7 - 14 * lift, -17 + 5 * bow, -33 - 139 * lift);
    }
    case 7: // Kaze rides the gale.
      return pose(8 * lift, 4 + 2 * breath, -7, -13 + breath, -166 + 9 * breath);
    case 8: { // Iwa stamps into a low, planted stance.
      const stamp = ease(12, 5);
      return pose(3 * stamp, -3 * lift + 10 * stamp - 3 * settle, 10, -18 - 8 * lift + 14 * stamp, -33 - 46 * lift + 66 * stamp);
    }
    case 10: { // Toki winds the clock to noon, then hops into a mocking bow.
      const sweep = ease(6, 32), bow = ease(53, 10) - .65 * ease(71, 16);
      const hop = Math.max(0, 1 - ((t - 48) / 10) ** 2);
      return pose(-3 * lift + 10 * bow, 5 * bow, 8 + 4 * lift,
        -18 - 3 * lift + 6 * bow, -33 - 57 * ease(0, 6) + 360 * sweep + 75 * bow, 12 * hop);
    }
    case 13: { // Hibiki reverses the dial, locks midnight and salutes.
      const wind = ease(0, 10), rewind = ease(10, 28), salute = ease(46, 14);
      return pose(5 * wind - 8 * rewind + 3 * salute, 4 * (wind - rewind) - 2 * salute,
        8 + 6 * wind - 7 * salute, -18 + 5 * wind - 15 * rewind + 6 * salute,
        -33 + 33 * wind - 450 * rewind - 36 * salute);
    }
    case 12: { // Fairy takes flight, drawing a spiral before pointing to a firefly.
      const rise = ease(5, 28), flourish = ease(8, 36);
      return pose(-3 * rise, 2 * (lift - rise), 8 + 5 * rise,
        -18 - 6 * rise, -33 - 376 * flourish + 6 * breath * settle, rise * (17 + 3 * breath));
    }
    default: // Karasu opens his mantle and raises the blade.
      return pose(0, -2 * lift, 8, -18 - 12 * lift, -33 - 57 * lift);
  }
}

// Head and trunk follow the same stance offsets as the pixel rig.
export function stance(f:Fighter){
 const s=f.state
 if(s==="paralyzed") return {dip:3,lean:-6,spin:0};
 const gale=(f.id===7||f.id===9)&&s==="dash"&&f.move==="gale"
 const dip=gale?5:f.duck?9:s==="land"||s==="tech"?Math.min(7,f.left*2):0
 const lean=gale?9:s==="dash"||s==="run"?4:s==="crouch"?2:s==="hit"?-3:s==="attack"?Math.round(f.face*(f.blade.hand.x-f.x)*.3):0
 const spin=s==="hit"&&!f.bladeLauncher&&f.power>=3.8&&f.platform<0?Math.floor(f.t/5)%4:0
 return {dip,lean,spin}
}
export function hurt(f:Fighter):Circle[]{
 const {x,y,face}=f,{dip,lean,spin}=stance(f)
 const body=(dx:number,dy:number,r:number)=>{
  for(let i=0;i<spin;i++)[dx,dy]=[dy,-dx]
  return {x:x+face*dx,y:y-15+dy,r}
 }
 return [body(lean,-11+dip,5.7),body(lean*.5,-2+dip*.7,6),body(0,9,5.8)]
}
// The renderer and simulation consume these same world-space endpoints.
export function pose(f: Fighter): Blade {
  const reachScale = f.swordScale || 1;
  if (f.flick) {
    // A lazy dip, a sharp wrist snap and an exaggerated little overshoot.
    const lift = [0, .15, .55, .81, .85, .86, .94, 1, .80, .32, -.05, 0][f.flick];
    const hand = { x: f.x + f.face * (10 - 4 * lift), y: f.y - 12 - 15 * lift };
    const a = (12 - 112 * lift) * Math.PI / 180;
    return {hand, active: false, tip: {
      x: round(hand.x + f.face * Math.cos(a) * bladeLength * reachScale),
      y: round(hand.y + Math.sin(a) * bladeLength * reachScale),
    }};
  }
  if (f.state === "perfect" || f.state === "victoryLand") {
    const { x, y, angle, height } = finishPose(f.id, f.t, f.state === "victoryLand");
    const a = angle * Math.PI / 180;
    const hand = { x: round(f.x + x * f.face), y: round(f.y + y - height) };
    return { hand, active: false, tip: {
      x: round(hand.x + f.face * Math.cos(a) * bladeLength * reachScale),
      y: round(hand.y + Math.sin(a) * bladeLength * reachScale),
    }};
  }
  const m = moves[f.move];
  let angle = -33,
    reach = 8,
    active = false,
    origin = f.duck ? 11 : 18;
  if (f.state === "attack" && m) {
    const progress = (f.t - m.startup) / m.active;
    const tilt = f.move === "forward" ? f.tilt * 18 : 0;
    active = progress > 0 && progress <= 1 && !f.spent;
    if (progress < 0) {
      const target=m.from+tilt
      const start=f.wind+360*Math.round((target-f.wind)/360)
      angle=lerp(start,target,f.t/m.startup);
      reach = 7;
    } else if (progress <= 1) {
      angle = lerp(m.from, m.to, progress) + tilt;
      reach =
        7 +
        (f.move === "forward" || f.move === "rush" ? 4 : 2) *
          Math.sin(Math.PI * progress);
    } else {
      const k = Math.min(1, (f.t - m.startup - m.active) / m.recovery);
      const end = m.to + tilt;
      angle = lerp(
        end,
        -33 + 360 * Math.round((end + 33) / 360),
        k * k * (3 - 2 * k),
      );
      reach = 7 + k;
    }
  } else {
    switch (f.state) {
      case "paralyzed":
        angle = 29;
        break;
      case "crouch":
        angle = f.id === 1 ? 0 : -10;
        break;
      case "squat":
        angle = -10;
        break;
      case "walk":
        angle = -26;
        break;
      case "dash":
      case "run":
      case "rise":
        angle = -194;
        break;
      case "shield":
        angle = -80;
        break;
      case "hit":
      case "fall":
        angle = -64;
        break;
      case "victory":
        angle = -79;
        break;
      case "ko":
        angle = -180;
        origin = 3;
        break;
    }
  }
  // Extend the visible cut through the active arc, easing in and out.
  const extra = f.move === "low" ? 13 : f.move === "forward" ? 7 : 0;
  const length = reachScale * (bladeLength + (extra && f.state === "attack"
    ? extra * Math.max(0, Math.min(1, f.t / m.startup, (m.startup + m.active + m.recovery - f.t) / m.recovery))
    : 0));
  const rad = (angle * Math.PI) / 180,
    dx = Math.cos(rad) * f.face,
    dy = Math.sin(rad);
  const hand = {
    x: round(f.x + dx * reach),
    y: round(f.y - origin + dy * reach),
  };
  return {
    hand,
    tip: {
      x: round(hand.x + dx * length),
      y: round(hand.y + dy * length),
    },
    active,
  };
}

/** Kaze/Karasu compact leading-shoulder capsule, shared by collision and debug view. */
export const galeShoulderRadius = 7;
export function galeShoulder(f: Fighter, x = f.x, y = f.y, face = f.face, active = true): Blade {
  const yy = round(y - 19);
  return {
    hand: { x: round(x + face * 2), y: yy },
    tip: { x: round(x + face * 21), y: yy },
    active,
  };
}

// Earliest time of contact between a linearly swept capsule and moving circle.
// Evaluate distance in the circle's frame. The closest point cannot approach
// faster than the faster endpoint. This bounds safe advancement, even at a
// high relative speed or when the nearest blade region changes mid-step.
export function sweep(
  prev: Blade,
  blade: Blade,
  before: Circle,
  after: Circle,
  radius = bladeRadius,
) {
  const ax = prev.hand.x - before.x,
    ay = prev.hand.y - before.y;
  const bx = prev.tip.x - before.x,
    by = prev.tip.y - before.y;
  const dax = blade.hand.x - after.x - ax,
    day = blade.hand.y - after.y - ay;
  const dbx = blade.tip.x - after.x - bx,
    dby = blade.tip.y - after.y - by;
  const speed = Math.max(Math.hypot(dax, day), Math.hypot(dbx, dby));
  let time = 0;
  for (let n = 0; time <= 1 && n < 96; n++) {
    const hx = ax + dax * time,
      hy = ay + day * time;
    const sx = bx + dbx * time - hx,
      sy = by + dby * time - hy;
    const u = Math.min(
      1,
      Math.max(0, -(hx * sx + hy * sy) / (sx * sx + sy * sy || 1)),
    );
    const dx = hx + u * sx,
      dy = hy + u * sy;
    const gap = Math.hypot(dx, dy) - radius - after.r;
    if (gap < 0.005)
      return {
        time,
        u,
        x: round(dx + lerp(before.x, after.x, time)),
        y: round(dy + lerp(before.y, after.y, time)),
      };
    if (!speed) return null;
    time += gap / speed;
  }
  return null;
}
export function contact(
  previous: Blade,
  blade: Blade,
  before: Circle[],
  after: Circle[],
  radius = bladeRadius,
) {
  let first: ReturnType<typeof sweep> = null;
  for (let j = 0; j < after.length; j++) {
    const result = sweep(previous, blade, before[j], after[j], radius);
    if (result && (!first || result.time < first.time)) first = result;
  }
  return first;
}
