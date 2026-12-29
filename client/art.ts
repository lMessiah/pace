import {
  box,
  line,
  disc,
  ink,
  light,
  gold,
  aqua,
  red,
  text,
  type C,
} from "./pixel";
import { terrain, surface, type Camera } from "./scenery";
import { drawFighter, geometry, schoolEmblem } from "./fighters";
import { crescentPosition } from "../shared/geometry";
import { rules } from "../shared/sim";
import type { Game } from "../shared/api";
import { stageWidth } from "../shared/stage";
export { thumbnail } from "./scenery";
export { portrait, drawFighter, schoolEmblem } from "./fighters";
const { min, max, ceil, abs, round: r, sin, cos } = Math;
const clamp = (v: number, a: number, b: number) => min(b, max(a, v));
type FX = Game["events"][number] & { tick: number };
let effects: FX[] = [],
  lastTick = -1,
  view: Camera | undefined,
  at = 0;
export function resetEffects() {
  effects = [];
  lastTick = -1;
  view = undefined;
}
export function captureEffects(g: Game, displayTick = g.tick) {
  if (g.tick <= lastTick) return;
  lastTick = g.tick;
  for (const e of g.events) effects.push({ ...e, tick: displayTick });
}
const gustRows = ["00111000", "01111100", "11000110", "01111100", "00110111", "00011110", "00001100"];
function gust(c: C, x: number, y: number, filled: boolean) {
  if (filled) for (let py = 0; py < gustRows.length; py++) for (let px = 0; px < 8; px++)
    if (gustRows[py][px] === "1") box(c, "#06251b", x + px + 1, y + py + 1, 1, 1);
  for (let py = 0; py < gustRows.length; py++) for (let px = 0; px < 8; px++) {
    if (gustRows[py][px] !== "1") continue;
    const edge = [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy]) => gustRows[py+dy]?.[px+dx] !== "1");
    if (filled) {
      box(c, edge ? "#147447" : py < 3 ? "#25cc78" : "#13a961", x + px, y + py, 1, 1);
      if ((py === 1 && px > 1 && px < 6) || (py === 4 && px === 5)) box(c, "#bbffdc", x + px, y + py, 1, 1);
    } else if (edge) box(c, "#244938", x + px, y + py, 1, 1);
  }
}
// Track the midpoint slowly, using the nearer edge as a hard safety bound.
// Platform jumps stay inside a dead zone so small hops don't pump the zoom.
export function camera(g: Game, time: number, fixed = false): Camera {
  if (fixed) return { x: 0, y: 0, zoom: 1 };
  const [a, b] = g.p;
  const world = stageWidth(g.stage);
  const l = max(0, min(a.x, b.x) - 44),
    h = min(world, max(a.x, b.x) + 44);
  const top = max(0, min(a.y, b.y) - 56),
    bottom = min(238, max(a.y, b.y) + 7);
  const dt = clamp(time - at, 0, 66);
  at = time;
  const allowed = min(480 / (h - l), 238 / (bottom - top));
  const minZoom = 480 / world;
  const target = clamp(
    min(480 / (abs(a.x - b.x) + 190), 270 / (abs(a.y - b.y) + 135)),
    max(1, minZoom),
    1.34,
  );
  const smooth = (x: number, y: number, d: number) =>
    x + (y - x) * (1 - Math.exp(-dt / d));
  const zoom = min(allowed, view ? smooth(view.zoom, target, 240) : target);
  const w = 480 / zoom,
    H = 270 / zoom;
  const cx = (a.x + b.x) / 2,
    cy = max(136, (a.y + b.y) * 0.5 - 53);
  const X = view ? smooth(view.x + 240 / view.zoom, cx, 145) : cx;
  const Y = view ? smooth(view.y + 135 / view.zoom, cy, 350) : cy;
  const y = clamp(Y - H / 2, max(0, bottom - 238 / zoom), min(270 - H, top));
  return (view = {
    zoom,
    x: clamp(X - w / 2, 0, world - w),
    y,
  });
}
function hud(c: C, g: Game, names: string[]) {
  g.p.forEach((f, i) => {
    const flip = (n: number) => (i ? 480 - n : n);
    const vulnerable =
      f.broken || f.shield < f.maxShield || f.state === "shield";
    c.save();
    if (i) {
      c.translate(480, 0);
      c.scale(-1, 1);
    }
    box(c, ink, 8, 239, 206, 27);
    box(c, "#723441", 12, 255, 198, 8);
    box(
      c,
      f.hp < 25 ? red : i ? "#ff785d" : "#7edcfc",
      12,
      255,
      1.98 * f.hp,
      8,
    );
    box(c, light, 12, 255, 1.98 * f.hp, 2);
    if (vulnerable) {
      box(c, ink, 8, 234, 206, 6);
      box(
        c,
        f.broken ? red : aqua,
        12,
        236,
        198 *
          (f.broken ? f.broken / rules.shield.penalty : f.shield / f.maxShield),
        2,
      );
    }
    for (let j = 0; j < 2; j++)
      disc(c, g.wins[i] > j ? gold : "#694556", 205 - j * 11, 247, 4);
    if (f.id === 7 || f.id === 9) {
      const recent = [...effects].reverse().find((e) => e.i === i && e.type === "galeSpend" && g.tick - e.tick >= 0 && g.tick - e.tick < 8);
      for (let j = 0; j < rules.galeForce.charges; j++) {
        const x = 13 + j * 11, y = 264;
        if (recent && recent.value === j) {
          const age = g.tick - recent.tick;
          for (let n = 0; n < 6; n++) {
            const a = n * 2.4, radius = 2 + age * 0.9 + n % 2;
            box(c, n % 2 ? "#baffd7" : "#27db82", x + 3.5 + cos(a) * radius, y + 3 + sin(a) * radius, 2, 2);
          }
        } else gust(c, x, y, f.id === 7 || j < f.galeCharges);
      }
      if (f.id === 7) {
        for (const [x0, y0, x1, y1] of [[69,266,72,263],[72,263,75,266],[75,266,72,269],[72,269,69,266],[74,266,77,263],[77,263,80,266],[80,266,77,269],[77,269,74,266]] as const)
          line(c, "#0b382d", x0, y0, x1, y1, 2);
        for (const [x0, y0, x1, y1] of [[69,266,72,263],[72,263,75,266],[75,266,72,269],[72,269,69,266],[74,266,77,263],[77,263,80,266],[80,266,77,269],[77,269,74,266]] as const)
          line(c, "#a4ffd0", x0, y0, x1, y1, 1);
      }
    }
    c.restore();
    text(
      c,
      names[i]?.slice(0, 16) || "P" + (i + 1),
      flip(12),
      242,
      light,
      2,
      i,
    );
    text(c, "" + f.hp, flip(167), 242, gold, 2);
  });
  box(c, ink, 217, 239, 46, 27);
  text(
    c,
    g.training ? "--" : g.ruleset.preset==="king-of-the-hill" ? "HILL" : g.suddenDeath ? "SD" : g.timer ? String(ceil(g.timer / 60)) : "SD",
    240,
    243,
    g.timer > 600 ? light : red,
    4,
  );
  if(g.ruleset.preset==="king-of-the-hill"){
    box(c,ink,164,218,152,14);
    box(c,"#37434a",170,222,140,5);
    box(c,"#7edcfc",170,222,140*Math.min(1,g.hillPoints[0]/1800),5);
    box(c,"#ff785d",310-140*Math.min(1,g.hillPoints[1]/1800),222,140*Math.min(1,g.hillPoints[1]/1800),5);
    text(c,`${Math.floor(g.hillPoints[0]/60)}s  ·  ${Math.floor(g.hillPoints[1]/60)}s`,240,208,gold,2);
  }
  const msg =
    g.phase === "intro"
      ? "ROUND " + (g.wins[0] + g.wins[1] + 1) + "  " + ceil(g.wait / 60)
      : g.phase === "end" || g.phase === "over"
        ? g.winner === -1
          ? "DRAW - REPLAY"
          : names[g.winner]?.slice(0, 16) + " WINS"
        : "";
  if (msg) {
    box(c, ink, 234 - 4 * msg.length, 75, 12 + 8 * msg.length, 22);
    text(c, msg, 240, 81, gold, 2);
  }
}
function sparks(c: C, g: Game, reduced: boolean) {
  for (const e of effects) {
    const n = g.tick - e.tick;
    const lifetime = e.type === "masterComboFinish" ? 38 : 20;
    if (n < 0 || n > lifetime) continue;
    const { x, y, type } = e;
    if (type === "galePlant" && n < 7 && !reduced) {
      for (let k = 0; k < 5; k++) {
        const dx = (k - 2) * (4 + n * 0.6);
        box(c, k % 2 ? "#56dfa0" : "#baffd7", x + dx, y - 2 - (k % 2) * n * 0.4, 3, 2);
      }
    } else if (type === "masterVanish" || type === "masterReappear") {
      if (reduced) continue;
      const age = n;
      for (let k = 0; k < 7; k++) {
        const a = k * 2.4 + age * 0.19;
        const radius = (type === "masterVanish" ? age : 18 - Math.min(18, age)) * 0.8 + (k % 3) * 2;
        const px = x + cos(a) * radius;
        const py = y - 10 + sin(a) * radius * 0.52;
        disc(c, k % 2 ? "#c2b992" : "#e5d7b1", px, py, Math.max(1, 4 - age * 0.13));
        if (k % 2 === 0) box(c, "#fff0c8", px + 2, py - 2, 2, 2);
      }
    } else if (type === "masterPursuit") {
      if (reduced || n > 6) continue;
      const dir = e.value ?? 1;
      const start = x + dir * (n * 4 - 10);
      const end = x + dir * (n * 2 + 17);
      for (const offset of [-7, 0, 7]) {
        const y0 = y - 14 + offset - n;
        line(c, "#922c40", start, y0, end, y0 - 4, 3);
        line(c, "#ffe6a3", start + dir * 4, y0, end, y0 - 4, 1);
      }
    } else if (type === "masterComboFinish") {
      const rise = reduced ? 0 : Math.min(12, n * .45);
      const scale = reduced ? 1 : 1 + Math.max(0, 4 - n) * .11;
      c.save();
      c.translate(x, y - 34 - rise);
      c.scale(scale, scale);
      c.globalAlpha *= Math.min(1, (38 - n) / 12);
      if (!reduced && n < 10) {
        const radius = 30 - n;
        for (const sign of [-1, 1]) {
          line(c, "#000000", -radius, sign * radius, radius, -sign * radius, 4);
          line(c, "#fff0c8", -radius, sign * radius, radius, -sign * radius, 1);
        }
      }
      // 武, drawn stroke by stroke so the seal needs no installed CJK font.
      disc(c, "#000000", 0, 0, 17);
      const strokes = [
        [-8,-8,-3,-8], [-11,-4,10,-4], [-4,-3,-4,7], [-4,1,0,1],
        [-9,1,-9,8], [-11,9,1,6], [2,-11,3,1], [3,1,6,7],
        [6,7,10,9], [10,9,11,4], [6,-10,9,-7],
      ];
      const visible = reduced ? strokes.length : Math.min(strokes.length, (n + 1) * 2);
      for (let k = 0; k < visible; k++) {
        const [ax, ay, bx, by] = strokes[k];
        line(c, k >= visible - 2 && n < 6 && !reduced ? "#ffffff" : "#ffe8a6", ax, ay, bx, by, 2);
      }
      c.restore();
    } else if (type === "tech") {
      if (n < 10)
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          box(c, aqua, x + cos(a) * (n + 12), y - 13 + sin(a) * (n + 12), 3, 3);
        }
    } else if (type === "break") {
      for (let j = 0; j < 9; j++)
        box(
          c,
          j % 2 ? aqua : light,
          x + (j - 4) * n * 0.65,
          y - 22 + (n * n) / 8 - n * (j % 3),
          3,
          5,
        );
    } else if (["dash", "land", "jump", "fast"].includes(type)) {
      if (n > 8 || reduced) continue;
      for (let k = -2; k <= 2; k++)
        box(
          c,
          "#fff2bb9a",
          x + k * (4 + n * 0.66),
          y - n * (k % 2 ? 1 : 0.5),
          6 - n * 0.47,
          3,
        );
    } else if (["hit", "block", "sweet", "firstBlood", "galeHit", "galeBlock", "armor"].includes(type) && n <= rules.galeForce.aerialWhirlwindFrames) {
      const sweet = type === "sweet";
      const crimson = type === "firstBlood";
      const gale = type === "galeHit" || type === "galeBlock" || type === "armor";
      if (type === "galeHit" && !reduced && n < rules.galeForce.aerialWhirlwindFrames) {
        // Three stacked, tapered spiral bands rise around the launched fighter
        // to make Gale read as a brief tornado instead of a generic hit spark.
        for (let band = 0; band < 3; band++) {
          const radius = 21 - band * 5 + Math.sin(n * 0.35 + band) * 1.5;
          const baseY = y - 8 - n * 1.55 - band * 9;
          const turn = n * 0.58 + band * 2.0;
          for (let segment = 0; segment < 4; segment++) {
            const a = turn + segment * 0.48;
            const b = a + 0.40;
            const x1 = x + cos(a) * radius;
            const y1 = baseY + sin(a) * radius * 0.42;
            const x2 = x + cos(b) * (radius + 1);
            const y2 = baseY + sin(b) * (radius + 1) * 0.42 - 2;
            line(c, "#076b43aa", x1, y1, x2, y2, 4);
            line(c, "#26c978cc", x1, y1, x2, y2, 2);
            if ((segment + band + n) % 3 === 0)
              box(c, "#c5ffe1", x2, y2, 2, 2);
          }
        }
      }
      if (crimson && n < 4) disc(c, "#e94d5f99", x, y, 4 + n);
      if (type === "armor" && n < 4) {
        line(c, "#83e3d6", x - 5 - n, y - 10, x + 5 + n, y - 10, 1);
        line(c, "#83e3d6", x, y - 15 - n, x, y - 5 + n, 1);
      }
      if (sweet && n < 3) disc(c, light, x, y, 8);
      for (let k = 0; k < (sweet ? 14 : gale ? 6 : 7); k++) {
        const a = k * 2.39,
          R = n * 1.6 + 1 + (k % 4),
          length = R + (11 - n) * (sweet ? 1.8 : 1);
        line(
          c,
          k % 2 ? light : type === "block" || type === "galeBlock" || type === "armor" ? aqua : crimson ? "#ed5c69" : gale ? "#75d9cf" : gold,
          x + cos(a) * R,
          y + sin(a) * R,
          x + cos(a) * length,
          y + sin(a) * length,
          2,
        );
      }
    }
  }
}
function masterAura(c: C, g: Game, reduced: boolean) {
  const f = g.p.find((fighter) => fighter.id === 9);
  if (!f) return;
  const x = f.x, y = f.y - 16, heat = 1 - Math.max(0, f.hp) / 100;
  const radius = 21 + heat * 10;
  if (f.state === "masterVanish") c.globalAlpha = Math.max(0, f.left / 30);
  disc(c, "#e4c66824", x, y, radius + 8);
  disc(c, "#edcf7229", x, y, radius);
  const marks = heat > .7 ? 5 : 3;
  for (let k = 0; k < marks; k++) {
    const a = (k * Math.PI * 2) / marks + (reduced ? 0 : g.tick * .012);
    const px = x + cos(a) * (radius + 3), py = y + sin(a) * (radius * .72);
    // Shide: the zig-zag paper streamers used on Shinto sacred ropes.
    // Keep them sparse and still enough to read as symbols, not confetti.
    line(c, "#17151bdc", px - 3, py - 5, px + 3, py - 5, 4);
    line(c, "#dfd2ad", px - 3, py - 5, px + 3, py - 5, 2);
    line(c, k % 2 ? "#fff1c8" : "#c5b88e", px - 2, py - 3, px + 2, py + 1, 2);
    line(c, k % 2 ? "#fff1c8" : "#c5b88e", px + 2, py + 1, px - 1, py + 5, 2);
    box(c, k % 2 ? "#8d3942" : "#907540", px - 1, py - 7, 2, 2);
  }
  c.globalAlpha = 1;
  if (g.phase === "intro" && g.tick < 70) {
    const schools = [["blade", "#c66a65"], ["wind", "#7bd3bd"], ["mountain", "#d8b962"]] as const;
    schools.forEach(([school, color], i) => {
      const a = (reduced ? 1 : g.tick * .075) + i * (Math.PI * 2 / 3);
      c.save();
      c.translate(x + cos(a) * 24, y - 10 + sin(a) * 15);
      c.scale(.72, .72);
      schoolEmblem(c, school, color);
      c.restore();
    });
  }
}
let layer: C | undefined;
export function scene(
  c: C,
  g: Game,
  time: number,
  names: string[],
  reduced: boolean,
  boxes: boolean,
  preview: boolean,
) {
  if (preview) resetEffects();
  if (reduced) time = 0;
  const v = camera(g, time, preview || reduced);
  const world = stageWidth(g.stage);
  const yOffset = world > 480 ? 450 : 0;
  const layerHeight = world > 480 ? 900 : 270;
  effects = effects.filter((e) => g.tick - e.tick < 42);
  c.save();
  c.imageSmoothingEnabled = false;
  c.scale(c.canvas.width / 480, c.canvas.height / 270);
  terrain(c, g.stage, v, time, !!g.zenNight);
  if (!layer) {
    const canvas = document.createElement("canvas");
    canvas.width = world;
    canvas.height = 270;
    layer = canvas.getContext("2d")!;
  }
  const w = layer;
  if (w.canvas.width !== world) w.canvas.width = world;
  if (w.canvas.height !== layerHeight) w.canvas.height = layerHeight;
  w.clearRect(0, 0, world, layerHeight);
  w.save();
  w.translate(0, yOffset);
  surface(w, g.stage, g.platforms, time, !!g.zenNight);
  masterAura(w, g, reduced);
  for (const f of g.p) {
    if (!f.crescent || reduced) continue;
    // Trace the simulated arc in vermilion and gold, tapering at the tail.
    for (let t = Math.max(0, f.t - 8); t < f.t; t++) {
      const a = crescentPosition(f.crescent, t);
      const b = crescentPosition(f.crescent, t + 1);
      const width = 9 - (f.t - t);
      line(w, "#af353e", a.x, a.y - 12, b.x, b.y - 12, width);
      line(w, "#ffe6a3", a.x, a.y - 14, b.x, b.y - 14, Math.ceil(width / 3));
    }
  }
  const rear = ["ko", "hit", "tech"].includes(g.p[1].state) ? 1 : 0;
  for (const i of [rear, 1 - rear]) {
    const entrance = g.phase === "intro" && g.p[i].id === 9 ? Math.max(0, 120 - g.wait) : undefined;
    drawFighter(w, g.p[i], time, g.costumes[i] || 0, entrance);
  }
  sparks(w, g, reduced);
  if (boxes) g.p.forEach((f) => geometry(w, f));
  w.restore();
  const shake = g.stop && !reduced && !boxes ? (g.stop % 2) * 2 - 1 : 0;
  c.drawImage(
    w.canvas,
    v.x,
    v.y + yOffset,
    480 / v.zoom,
    270 / v.zoom,
    shake,
    0,
    480,
    270,
  );
  if (!preview) hud(c, g, names);
  c.restore();
}
