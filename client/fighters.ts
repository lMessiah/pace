import {finishPose, stance} from "../shared/geometry"
import { box, line, disc, ink, light, gold, aqua, red, type C } from "./pixel";
import {
  bladeLength,
  shieldRadius,
  hurt,
  bladeRadius,
  galeShoulder,
} from "../shared/geometry";
import { hibikiId, fairyId, tokiId, rules, hasGaleForce, isKarasu, breakArmorActive } from "../shared/sim";
import type { Fighter, Blade } from "../shared/api";
const { sin, cos, round: r, min, max, abs } = Math;
const dyes = [
  ["#17345e", "#306fae", "#59c4f4", "#c4faff", "#152345", "#2f4078", "#627fc1"],
  ["#34544c", "#588769", "#d2ead4", "#fffbe7", "#8da4a4", "#d4e5da", "#fffdef"],
  ["#662139", "#bb2544", "#f55047", "#ff9d67", "#48152b", "#931c36", "#ed4f40"],
  ["#3d3158", "#7251a1", "#c2a0ef", "#fff0d6", "#261d43", "#493c70", "#a493d2"],
  ["#305064", "#318392", "#72cfb7", "#e8ffc5", "#193448", "#266276", "#7cbfa9"],
  ["#70502d", "#ae7a37", "#e6b866", "#fff1c1", "#3e2d27", "#80603b", "#c2a069"],
  ["#43515b", "#777d7a", "#bbc0ac", "#fff4d5", "#252d36", "#5c6870", "#a4aaa2"],
  ["#24515a", "#438f8a", "#a7ded0", "#eff7d5", "#183747", "#397c7c", "#d8bd83"],
  ["#4a4b50", "#77746c", "#c1b895", "#fff0c8", "#292d34", "#6e665b", "#d7b86d"],
  ["#17191d", "#282a2d", "#49443b", "#f0d99a", "#101317", "#383a3a", "#c4a456"],
];
const faces = [
  [
    "   ###         ",
    "  #hhg# ####   ",
    " #hhhg##gggg#  ",
    " #hhg#ggllggg# ",
    "#ghh#hggggglgg#",
    "#ghh#hhhhghggg#",
    "#ghh#hmmhghgg# ",
    "#ghh#hhghg#gh# ",
    "#ghh#hhghfs#h# ",
    "#ghh#hhhfsfff# ",
    "#hh #hhss#ff#  ",
    "#h  #hhsfewfe# ",
    "    #hhsfwwfw# ",
    "    #hhssfsss# ",
    "     #hh#fff#  ",
    "       ##sss#  ",
  ],
  [
    "      #    #   ",
    "   # #l#  #l#  ",
    "   #l#ll##ll#  ",
    "  #glllllllg## ",
    " #gggllllglgll#",
    "  #hgglllgggl# ",
    " #hhggggggghg# ",
    "  #hbbbbcccc## ",
    "  #habbbbcbb#  ",
    " #hhhgghffhf#  ",
    "  #hhgffeffe#  ",
    "   #hgsfwffw#  ",
    "   #hhssffff#  ",
    "    #hhsfssf#  ",
    "     #hssff#   ",
    "      ##ss#    ",
  ],
  [
    "   #    #     #",
    "   #g###g#   #g",
    "  #hgggglg###g#",
    " ##hgggllgggg# ",
    "#ghhhgggglgggg#",
    " #hhghhgggghgg#",
    "##ghhhhgghfhg# ",
    " #hhghhhgfffh# ",
    "#ghhhhhgsfff#  ",
    " #hgghhgsfffs# ",
    " #hhhhhs##fs## ",
    " #hghhsfweffw# ",
    "  #hhhsfsffs#  ",
    "  #hhhsffmff#  ",
    "    ##hssff#   ",
    "      ##ss#    ",
  ],
];
while (faces.length < 7) faces.push(faces[faces.length % 3]);
faces.push(
  [
    "     #         ", "   ##l###      ", "  #lllllll#    ", " #llllllggg#   ",
    "#gggllllgggg#  ", " ##ghggggg#     ", "   #hgggg##     ", "  #hhgggggh#    ",
    " #hhggggghhh#  ", " #hhggggghhf#  ", "  #hhgghhff#    ", "   #hhsfff#     ",
    "    #hssff#     ", "    #hhsss#      ", "     #hss#       ", "      ##         ",
  ],
  [
    "    ######     ", "   #llllll#    ", "  #llllllgg#   ", " #gggggggggg#  ",
    " #ghhggggghg#  ", " #hhhhgggghhh# ", " #hhhhhggghhh# ", " #hhhhhggghhh# ",
    " #hhhhhhghhhh# ", "  #hhhggghhhh# ", "   #hhgggghh#   ", "    #hssff#     ",
    "   #hhsssff#    ", "  #hhhssss#     ", "   #hhsss#      ", "    ####        ",
  ],
);
faces.push([
  "     #  #      ", "   ##llll##    ", "  #llllllll#   ", " #llllglllll#  ",
  "#gggllllllggg# ", "#ggggllllgggg# ", " #gggllllggg#  ", "  #ghhhhhhgh#  ",
  "  #hhhhhhhhh#  ", " #hha#hhh#ahh# ", " #hh##hhh##hh# ", " #hhhggggghhh# ",
  "  #hhggggghh#  ", "   #hgggggh#   ", "    #hsssh#    ", "     #sss#     ",
]);
// Toki's twin knots, raised brows, pink cheeks and crooked grin.
dyes.push(["#71254a", "#e34851", "#ffba32", "#fff4b1", "#261932", "#663452", "#ee8251"]);
faces.push([
  "   ###     ###  ", "  #hgg#   #hgg# ", "  #hhh#####hhh# ",
  "   #ccccccccc#  ", "  #hhggghhhhgh# ", " #hhhhhhhhhhhh# ",
  " #hhhffhhfffhh# ", " #hhfefffffffh# ", " #hfffeffffeff# ",
  " #hfffeffffef#  ", " #sfssfffffss#  ", "  #fff####wff#  ",
  "  #sfff#bb#f#   ", "   #sffffff#    ", "    ##sss##     ", "      ###       ",
]);
dyes[fairyId] = ["#344472","#566ac1","#64fada","#fff6ad","#622867","#cd539a","#ffb5ce"];
faces[fairyId] = [
  "  m   m   m   ", "  #mgglggm#   ", " #ggllllggg#  ", "#gglllggghgg# ",
  "#gglgghhffhg# ", "#hggghfffffh# ", "#hghffeffefh# ", "lhhfffwffwfhhl",
  " lhfssffffshl ", " #ghfffbffhg# ", " #hggffffggh# ", "  #hgsssshg#  ",
];
dyes[hibikiId] = ["#191635","#463478","#e7ae4b","#fff2b0","#161332","#775294","#67eee0"];
faces[hibikiId] = [
  "      mmm     ", "    ##mgm##   ", "   #mglllgm#  ", "  #mlllellllm# ",
  "  #lllleelll# ", "  #mlllllllm# ", "  #hmglllgmh# ", "  #hhmmmmmhh# ",
  "  #hfefffefh# ", "  #gfwfffwfg# ", "   #ggbbbgg#  ", "    #mmmmm#   ",
];
const costumeDyes = [
  null,
  ["#432b58", "#78509a", "#c594cf", "#fff0d6"],
  ["#5b3325", "#a95b37", "#ecaa62", "#fff0b5"],
  ["#183b3a", "#30746c", "#7bc6a0", "#ecf5cf"],
] as const;
function dye(id: number, costume: number) {
  const p = dyes[id];
  if (!costume || id === 10) return p;
  return [...(costumeDyes[costume] || costumeDyes[0] || []), ...p.slice(4)];
}
// Scanline sprite map. Hair, trim and cloth inks are shared with the costume.
function head(c: C, id: number, p: string[], solidColor?: string) {
  const fill = (color: string) => solidColor ?? color;
  const palette: Record<string, string> = {
    "#": ink,
    h: fill(p[4]),
    g: fill(p[5]),
    l: fill(p[6]),
    a: fill(p[0]),
    b: fill(p[1]),
    c: fill(p[2]),
    m: fill(gold),
    s: fill("#cf795d"),
    f: fill("#ffcc95"),
    w: fill(light),
    e: ink,
  };
  faces[id].forEach((row, j) => {
    for (let i = 0; i < row.length; i++)
      if (row[i] !== " ") box(c, palette[row[i]], i - 8, j - 15);
  });
}
export function portrait(c: C, id: number, costume: number) {
  const p = dye(id, costume);
  c.save();
  box(c, p[0], 0, 0, 32, 32);
  for (let j = 0; j < 32; j++) box(c, p[1], 30 - j, j, 3 + j);
  c.translate(15, 30);
  c.scale(2, 2);
  box(c, p[0], -7, -3, 13, 5);
  line(c, p[3], -5, -3, 3, 1, 2);
  line(c, p[1], 4, -2, -2, 1, 2);
  head(c, id, p);
  if (id === 9) {
    line(c, gold, 8, 24, 21, 17, 1);
    line(c, gold, 9, 27, 22, 20, 1);
  }
  c.restore();
}
export function schoolEmblem(c: C, school: string, color: string) {
  c.save();
  c.imageSmoothingEnabled = false;
  if (school === "special") {
    for (let i = 0; i < 7; i++) {
      const w = i < 4 ? 1 : i === 4 ? 2 : i === 5 ? 3 : 6;
      for (const sign of [-1,1]) box(c, color, 8-w, 8+sign*(6-i), 2*w, 1);
    }
    box(c, light, 7, 7, 2, 3);
    box(c, gold, 12, 3, 2, 2);
  } else if (school === "blade") {
    line(c, color, 4, 12, 12, 4, 2);
    line(c, light, 6, 12, 14, 4, 1);
    line(c, gold, 3, 10, 7, 14, 2);
    box(c, ink, 2, 13, 3, 2);
  } else if (school === "wind") {
    line(c, color, 2, 7, 7, 5, 2);
    line(c, color, 7, 5, 10, 2, 2);
    line(c, light, 7, 6, 14, 7, 2);
    line(c, color, 7, 7, 11, 12, 2);
    line(c, gold, 7, 7, 3, 11, 1);
  } else {
    line(c, color, 2, 12, 4, 7, 2);
    line(c, color, 4, 7, 8, 8, 2);
    line(c, light, 8, 8, 11, 3, 2);
    line(c, color, 11, 3, 14, 10, 2);
    line(c, color, 14, 10, 12, 13, 2);
    line(c, gold, 12, 13, 3, 13, 2);
  }
  c.restore();
}
function ring(
  c: C,
  color: string,
  x: number,
  y: number,
  radius: number,
  weight = 1,
) {
  for (let j = 0; j < 8 * radius; j++) {
    const a = (j * Math.PI) / (4 * radius);
    box(c, color, x + radius * cos(a), y + radius * sin(a), weight, weight);
  }
}
function blade(c: C, f: Fighter, p: string[]) {
  const { hand: h, tip: t, active } = f.blade;
  const bladeLength = Math.hypot(t.x-h.x,t.y-h.y) || 1;
  const dx = (t.x - h.x) / bladeLength,
    dy = (t.y - h.y) / bladeLength;
  const sx = abs(dy) > 0.6 ? 1 : 0,
    sy = abs(dy) <= 0.6 ? 1 : 0;
  line(c, ink, h.x - 4 * dx - 1, h.y - 4 * dy - 1, t.x - 1, t.y - 1, 3);
  line(c, active ? p[2] : "#74bdce", h.x, h.y, t.x, t.y);
  line(c, light, h.x + sx, h.y + sy, t.x + sx, t.y + sy);
  line(
    c,
    gold,
    h.x + dx * 3 - dy * 3,
    h.y + dy * 3 + dx * 3,
    h.x + dx * 3 + dy * 3,
    h.y + dy * 3 - dx * 3,
    2,
  );
  box(c, p[2], h.x - 5 * dx, h.y - 5 * dy, 2, 2);
  box(c, ink, h.x - 2, h.y - 2, 5, 5);
  box(c, "#ffb785", h.x - 1, h.y - 1, 3, 3);
  if (active) {
    box(c, light, t.x - 2, t.y, 5);
    box(c, light, t.x, t.y - 2, 1, 5);
  }
}
function trail(c: C, b: Blade, prev: Blade, color: string) {
  for (let j = 0; j < 10; j++) {
    const q = 1 - j * 0.07;
    const end = (l: Blade) => [
      l.hand.x + (l.tip.x - l.hand.x) * q,
      l.hand.y + (l.tip.y - l.hand.y) * q,
    ];
    const [x, y] = end(prev),
      [X, Y] = end(b);
    // Arc highlights are cosmetic. The underlying collision chord is drawn in geometry().
    const fade = [
      light,
      color + "cc",
      color + "aa",
      color + "55",
      color + "33",
      color + "33",
      color + "22",
      color + "22",
      color + "11",
      color + "11",
    ][j];
    const dx = x - X,
      dy = y - Y;
    const mx = (x + X) / 2,
      my = (y + Y) / 2;
    const outward = Math.min(3, (dx * dx + dy * dy) / 140);
    const ax = mx + (outward * (mx - b.hand.x)) / bladeLength,
      ay = my + (outward * (my - b.hand.y)) / bladeLength;
    const trim = j * 0.055;
    line(c, fade, x + (ax - x) * trim, y + (ay - y) * trim, ax, ay, 2);
    line(c, fade, ax, ay, X, Y, 2);
  }
}
function galeWind(c: C, frame: number, black: boolean) {
  const colors = black ? ["#000000", "#17171d", "#9999a4"] : ["#126b47", "#24ca7b", "#b3ffcf"];
  for (let band = 0; band < 3; band++) {
    const phase = frame * 0.34 + band * 2.05;
    const rx = 10 + band * 2;
    const ry = 6 + band * 1.5;
    let px = 0, py = 0;
    for (let n = 0; n <= 8; n++) {
      const a = phase + n * 0.48;
      const x = 1 + Math.cos(a) * rx + n * 1.05;
      const y = -15 + Math.sin(a) * ry - n * 0.25;
      if (n > 0 && n % 3 !== 0) line(c, colors[band], px, py, x, y, band === 2 ? 1 : 2);
      px = x; py = y;
    }
  }
  for (let n = 0; n < 4; n++) {
    const a = frame * 0.7 + n * 1.75;
    box(c, black ? (n % 2 ? colors[2] : colors[0]) : n % 2 ? "#baffd7" : "#39df91", 6 + Math.cos(a) * 14, -17 + Math.sin(a) * 9, 2, 2);
  }
}
function victoryEffects(c: C, id: number, t: number, p: string[]) {
  const bloom = min(1, t / 18);
  if (id === fairyId) {
    // Fireflies spiral upward around the wings, trailing smaller lights.
    for (let k = 0; k < 9; k++) {
      const age = (t + k * 7) % 63;
      const a = k * 2.4 + t * .085;
      const radius = (20 + 10 * sin(age * .05)) * bloom;
      const x = radius * cos(a), y = 12 - age + 5 * sin(a);
      const color = k % 2 ? "#96ffed" : "#ffef89";
      disc(c, color + "40", x, y, 3);
      box(c, color, x - 1, y - 1, 3, 3);
      box(c, light, x, y);
      box(c, color, radius * cos(a - .18), y + 3);
      if (sin(t * .25 + k) > .6) {
        line(c, light, x - 3, y, x + 3, y);
        line(c, light, x, y - 3, x, y + 3);
      }
    }
  } else if (id === hibikiId) {
    // Echo the sword angle in two hands. Both stop at twelve on frame 38.
    const lock = 38, cy = -25;
    const age = max(0, t - lock);
    const spread = 1 - (1 - min(1, age / 12)) ** 3;
    const radius = r(14 + 14 * bloom);
    const angle = finishPose(id, min(t, lock), false).angle * Math.PI / 180;
    const mint = "#67eee0";
    if (age < 12) {
      c.save();
      c.globalAlpha *= 1 - spread;
      disc(c, "#191635bb", 0, cy, radius);
      ring(c, gold, 0, cy, radius);
      ring(c, "#775294", 0, cy, radius - 3);
      for (const a of [angle, (angle + Math.PI / 2) / 5 - Math.PI / 2]) {
        const length = a === angle ? radius - 2 : radius - 9;
        line(c, mint, 0, cy, length * cos(a), cy + length * sin(a), 2);
      }
      c.restore();
    }
    for (let k = 0; k < 12; k++) {
      const a = k * Math.PI / 6;
      const major = k % 3 === 0;
      const d = radius - 2 + spread * (major ? 12 : 7);
      const x = d * cos(a), y = cy + d * sin(a);
      const color = major ? gold : mint;
      const size = major ? 3 : 1;
      line(c, color, x - size, y, x + size, y);
      line(c, color, x, y - size, x, y + size);
      box(c, light, x, y);
    }
    if (t >= lock && age < 10) {
      ring(c, mint, 0, cy, 28 + age * 2);
      const flare = 10 - age;
      line(c, light, -flare, cy - 28, flare, cy - 28, 2);
      line(c, light, 0, cy - 28 - flare, 0, cy - 28 + flare);
    }
  } else if (id === tokiId) {
    // The blade is the clock's minute hand. The hour marks burst at noon.
    const burst = max(0, t - 38);
    const {x, y} = finishPose(id, min(t, 38), false);
    if (!burst) {
      disc(c, "#49223c99", x, y, 24 * bloom);
      ring(c, gold, x, y, r(24 * bloom));
      line(c, p[2], x, y, x + 11 * bloom, y - 6 * bloom, 2);
    }
    for (let k = 0; k < 12; k++) {
      const a = k * Math.PI / 6;
      const radius = 21 * bloom + min(16, burst * .85);
      const dx = x + radius * cos(a);
      const dy = y + radius * sin(a) - burst + .032 * burst ** 2;
      if (burst) {
        if (dy < 0) line(c, k % 2 ? gold : p[2], dx, dy,
          dx + 3 * sin(a + burst * .3), dy + 3 * cos(a + burst * .3), 2);
      } else {
        const length = k % 3 ? 2 : 5;
        line(c, light, dx, dy, dx - length * cos(a), dy - length * sin(a), 2);
      }
    }
  } else if (id === 1) {
    const radius = r(23 * bloom);
    disc(c, "#81f5ce29", 2, -18, radius);
    ring(c, "#a9f5ce", 2, -18, radius);
    for (let k = 0; k < 4; k++) {
      const a = t * .045 + k * Math.PI / 2;
      const x = 2 + radius * cos(a), y = -18 + radius * sin(a);
      box(c, light, x - 2, y, 5);
      box(c, light, x, y - 2, 1, 5);
    }
  } else if (id === 2 || id === 3) {
    for (let k = 0; k < 12; k++) {
      const age = (t + k * 11) % 46;
      const x = (k * 17 % 62) - 31 + 6 * sin(age * .16);
      const y = id === 2 ? -age : age - 46;
      if (id === 2) {
        box(c, age < 15 ? gold : p[2], x, y, 2, 3);
        box(c, "#ff8c43", x + 1, y - 2);
      } else {
        const d = sin(.2 * age) * 3;
        line(c, k % 2 ? "#f28060" : "#ffbc62", x - d, y, x + d, y + 2, 2);
        box(c, gold, x, y - 1, 2, 3);
      }
    }
  } else if (id === 4) {
    for (let k = 0; k < 3; k++) {
      for (let x = -32; x <= 32; x++) {
        const y = -4 - 4 * k + sin(x * .12 - t * .13 + k) * (4 + 2 * k);
        box(c, p[k], x, y, 1, 3);
        if ((x + t + 35) % 7 < 4) box(c, "#aaffee", x, y);
      }
    }
  } else if (id === 5) {
    for (let k = 0; k < 5; k++) {
      const age = (t + k * 13) % 60;
      const x = age - 32, y = -21 - age * .62 - 8 * sin(k);
      const flap = 5 * sin(age * .39 + k);
      for (const d of [-1, 1]) line(c, light, x, y, x + d * 6, y + flap - 2, 2);
    }
  } else if (id === 6) {
    const radius = r(17 * bloom);
    disc(c, "#ae493f", 0, -23, radius);
    ring(c, gold, 0, -23, radius);
    for (let k = 0; k < 4; k++)
      box(c, "#ffc37c", -26 + (k * 14 + t * .26) % 46, -26 + k * 5, 15, 1);
  } else if (id === 7) {
    for (let k = 0; k < 9; k++) {
      const x = 29 - (k * 23 + t * 3) % 92;
      const y = -4 - k * 3 + 3 * sin(t * .17 + k);
      line(c, k % 2 ? "#26dc88" : "#aaffcd", x, y, x - 13 - k, y + 3, 2);
      box(c, "#9dffd8", x + 3, y - 1, 3);
    }
    galeWind(c, t * .6, false);
  } else if (id === 9) {
    for (const d of [-1, 1]) for (let k = 0; k < 8; k++) {
      const x = d * (38 - k * 2) * bloom;
      const y = -18 + (k * 5 - 27 + 4 * sin(t * .09 + k * .2)) * bloom;
      line(c, ink, 0, -19, x, y, 5);
      line(c, p[1], 0, -19, x, y, 3);
      line(c, k % 2 ? gold : p[2], x * .75, .75 * y - 5, x, y);
    }
  }
}

// A short spray of shards on impact, followed by thin cracks at the point.
function impact(c: C, age: number, x: number, color: string) {
  if (age < 0) return;
  for (const d of [-1, 1]) {
    const span = min(18, age * 3);
    line(c, ink, x, 0, x + d * span * .6, 2, 2);
    line(c, color, x + d * span * .6, 2, x + d * span, 0);
    if (age < 16) for (let k = 1; k <= 4; k++) {
      const y = -sin(age * Math.PI / 16) * (3 + k * 2);
      box(c, k % 2 ? color : light, x + d * age * k * .45, y, 2, 2);
    }
  }
}

export function drawFighter(c: C, f: Fighter, time: number, costume: number, entranceFrame?: number) {
  const { id, state: s, face, t } = f;
  const galeActive = (id === 7 || id === 9) && s === "dash" && f.move === "gale" && t >= rules.galeForce.activeFirst - 1 && t < rules.galeForce.activeLast;
  const galePlant = (id === 7 || id === 9) && s === "galePlant";
  const blackGale = isKarasu(id);
  const galeColor = blackGale ? "#000000" : "#39df91";
  const solidColor = galeActive || galePlant ? galeColor : undefined;
  const p = solidColor ? Array(7).fill(solidColor) as string[] : dye(id, costume);
  const run = s === "run" || s === "dash",
    walk = s === "walk" || run,
    air = f.platform === -1;
  const hit = s === "hit",
    guard = s === "shield";
  const leanBack = hit;
  const swing = s === "attack";
  const brace = s === "victoryLand", perfect = s === "perfect";
  const finish = brace || perfect ? finishPose(id, t, brace) : undefined;
  const {dip, lean:baseLean, spin} = stance(f);
  const duck = f.recoil && !air ? max(0, 7 - r(f.t / 4)) : finish?.dip ?? dip;
  const lean = f.recoil ? (air ? -5 : 4) : f.flick ? -3 : finish?.lean ?? (baseLean + (galePlant ? 4 : 0));
  const bob =
    duck +
    (walk
      ? r(sin(t * (run ? 0.85 : 0.58))) - Number(run)
      : s === "idle"
        ? r(sin(time / (235 + id * 15)))
        : 0);
  const step = walk ? r((run ? 6 : 4) * sin(t * (run ? 0.44 : 0.29))) : 0;
  const fast = f.fast || s === "drop";
  const double = s === "rise" && !f.jumps;
  const height = r(finish?.height ?? 0);
  const x = r(f.x),
    y = r(f.y - height - (s === "ko" ? Math.min(t, 52) * 0.32 : 0));
  const hx = face * (f.blade.hand.x - x),
    hy = f.blade.hand.y - y;
  const gale = (id === 7 || id === 9) && s === "dash" && f.move === "gale";
  const galeReadyDash = hasGaleForce(id) && s === "dash" && !gale;
  if (f.blade.active) trail(c, f.blade, f.previous, p[2]);
  c.save();
  if (s === "ko") c.globalAlpha = Math.max(0, 1 - Math.max(0, t - 48) / 42);
  if (id === 9 && s === "masterVanish") c.globalAlpha = Math.max(0, f.left / 30);
  c.translate(x, y);
  c.scale(face, 1);
  if (f.recoil && air) {
    c.rotate(-.16 - .28 * sin(min(1,t/13)*Math.PI));
    for (let j=0; j<3; j++) {
      const px = -12 + j*10, py = -32 + (t*3+j*5)%13;
      line(c, id===9 ? "#b9a2ff" : aqua, px, py, px+3, py-8);
    }
  }
  if (!(perfect && id === hibikiId) && (id === hibikiId || f.slowStacks || s === "timeLock" || s === "counter")) {
    const active = s === "timeLock" || s === "counter" || !!f.slowStacks;
    const radius = active ? 23 : 14, cy = active ? -16 : -22;
    const color = active ? "#72ffef" : gold;
    ring(c, "#352251", 0, cy, radius+1);
    ring(c, color, 0, cy, radius);
    for (let j=0; j<12; j++) {
      const a = j*Math.PI/6, inner = radius - (j%3 ? 2 : 5);
      line(c,j%3 ? color : light,inner*cos(a),cy+inner*sin(a),radius*cos(a),cy+radius*sin(a));
    }
    const a = s==="timeLock" ? -Math.PI/2 : active ? -t*.19 : time*.001;
    line(c, color, 0, cy, (radius-2)*cos(a),cy+(radius-2)*sin(a),2);
    line(c, gold, 0, cy, -8, cy-8,2);
    const stacks = f.slowStacks || 0;
    for (let j = 0; j < stacks; j++) box(c, gold, j*5-6, cy-radius-5, stacks-j < 1 ? 1 : 3, 3);
  }
  if (id === fairyId) {
    const span = perfect ? 19 + r(6 * sin(t * .48)) : 15 + r(4 * sin(time * .018));
    for (const side of [-1, 1]) {
      for (let j = 0; j < span; j++) {
        const w = r(5 * sin(Math.PI * j / span));
        const x = side * j - 3;
        box(c, "#80fff0bb", x, -17-j-w, 1, 2*w+1);
        box(c, "#faffcf", x, -17-j-w, 1, 1);
        box(c, "#c8a9ffcc", x, -17+r(j*.5), 1, w+1);
      }
      box(c, light, side * span - 3, -18-span, 2, 2);
    }
  }
  if (f.flick && f.flick <= 9 && f.flick >= 3) {
    // The tiny star hangs in the air a beat after the swipe.
    if (f.flick >= 6) {
      for (let j = 0; j < 3; j++) {
        const start = (9 - f.flick) * .38 + j * .14;
        const radius = 23 + j * 4;
        for (let k = 0; k < 6; k++) {
          const a = start + k * .09;
          box(c, j === 1 ? light : gold, 8 + radius * Math.cos(a), -19 - radius * sin(a), 2, 1);
        }
      }
    }
    if (f.flick <= 7) {
      const size = 5 - Math.abs(f.flick - 5) * 2;
      line(c, gold, 12 - size, -51, 12 + size, -51);
      line(c, light, 12, -51 - size, 12, -51 + size);
    }
  }
  if (perfect) victoryEffects(c, id, t, p);
  if (!air) disc(c, "#29172980", 0, height, 15 - height * .25, 2);
  if (s === "dash" || fast || (hit && abs(f.vx) > 3)) {
    for (let k = 0; k < 5; k++) {
      const n = k * 6 + t * 3;
      if (fast) box(c, p[(k % 2) + 1], k * 5 - 10, -24 - (n % 16), 1, 11);
      else
        box(
          c,
          p[(k % 2) + 1],
          -Math.sign(f.vx) * face * ((n % 24) + 7),
          -6 - k * 4,
          -Math.sign(f.vx) * face * (8 + k),
        );
    }
  }
  if (galeReadyDash) {
    line(c, blackGale ? "#00000088" : "#26c97844", -12, -27, 8, -23, 2);
    line(c, blackGale ? "#aaaaaa66" : "#8fffc466", -11, -22, 10, -20, 1);
  }
  if (gale) {
    line(c, blackGale ? "#000000cc" : "#16b96788", -14, -23, -24, -16, 3);
    line(c, blackGale ? "#141419bb" : "#40ec9588", -13, -19, -22, -15, 2);
    if (galeActive) galeWind(c, t, blackGale);
  }
  if (galePlant) galeWind(c, t + rules.galeForce.activeLast, blackGale);
  if (f.invuln && s !== "ko") c.globalAlpha = 0.6;
  if (s === "ko") {
    // A small mythic send-off: a pixel halo and folded wings as the fighter rises.
    c.globalAlpha *= 0.72;
    ring(c, "#fff0c8", -1, -35, 7, 1);
    for (let side of [-1, 1]) {
      for (let row = 0; row < 4; row++) {
        const yy = -25 + row * 3 + Math.sin(t * 0.12 + row) * 1.4;
        line(c, "#fff0d6", side * 4, yy, side * (11 + row), yy - 3, 2);
        box(c, row % 2 ? "#eadfbf" : "#fff8df", side * (8 + row), yy - 4, 3, 2);
      }
    }
    c.globalAlpha *= 0.45;
  } else if(spin) {
    c.translate(0, -15);
    c.rotate(-Math.PI * .5 * spin);
    c.translate(0, 15);
  }
  if (id === 1 && s === "crouch" && f.platform >= 0) {
    const pulse = sin(t * .14);
    disc(c, p[1] + "48", 0, -13, 16 + pulse);
    ring(c, p[1], 0, -13, 16 + pulse, 1);
    for (let j = 0; j < 10; j++) {
      const age = (t + j * 13) % 32;
      const dx = (j % 2 ? 1 : -1) * (12 + 5 * sin(age * .12 + j));
      box(c, age < 22 ? p[1] : p[2], dx, -age, 2, 4 - age / 12);
    }
  }
  if (id === 6) {
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      c.translate(side * lean + 3, -19 + bob);
      // Scene time stays at zero with reduced motion.
      c.rotate(.45 * sin(time * (air ? .016 : .008)));
      c.translate(-3, 0);
      for (let j = 2; j >= 0; j--) {
        const x = 13 - j;
        const y = -6 + j * 3;
        const joint = 8;
        line(c, ink, 3, 0, joint, y + 3, 4);
        line(c, ink, joint, y + 3, x, y, 4);
        const shade = j % 2 ? p[2] : p[3];
        line(c, shade, 3, 0, joint, y + 3, 2);
        line(c, shade, joint, y + 3, x, y, 2);
        line(c, light, joint, y + 2, x, y - 1, 1);
      }
      c.restore();
    }
  }
  // Trailing ties, a ribbon for Rei, knotted headband for Aki, torn mantle for Ren.
  const lift = fast || leanBack ? -1 : s === "rise" ? 1 : 0;
  for (let k = 0; k < (id === 6 ? 0 : id === 1 ? 2 : 1); k++) {
    const len = id === 2 || id === 9 ? 17 : 18;
    for (let j = 0; j < len; j++) {
      const Y =
        (id === 1 ? -27 : -19) +
        bob +
        lift * j * 0.6 +
        j * (k ? 0.43 : 0.15) +
        2 * sin(time * 0.009 - j * 0.37 + k);
      box(
        c,
        p[k ? 0 : 1],
        lean - 4 - j,
        Y,
        2,
        id === 2 ? max(1, 9 - j * 0.6) : 3 - k,
      );
      box(c, p[2], lean - 4 - j, Y);
    }
  }
  // Sandals, folded hakama and hem.
  for (const d of [-1, 1]) {
    const footX = height ? d * (id === fairyId ? 4 : 7) :
      d * (4 + id + (run ? 2 : 0) + step + (duck ? 2 : 0) + (swing ? 2 : 0)) +
      (air ? -1 : 0);
    const footY = height ? (d > 0 ? -4 : -1) : air
      ? fast
        ? -1
        : d > 0 === double
          ? -7
          : -2
      : walk && d * cos(t * (run ? 0.44 : 0.29)) > 0
        ? -3
        : 0;
    line(c, ink, -2, -9 + bob * 0.5, footX - 2, footY - 4, 5);
    box(c, ink, footX - 2, footY - 3, 7, 3);
    box(c, p[2], footX - 1, footY - 4, 3, 2);
    box(c, solidColor ?? "#efad72", footX, footY - 2, 4, 1);
    line(c, p[0], -3, -12 + bob * 0.6, footX * 0.74 - 3, footY - 8, 6);
    line(c, p[1], -1, -11 + bob * 0.6, footX * 0.74, footY - 7, 2);
  }
  if (double || s === "tech") {
    for (let j = 0; j < 5; j++) box(c, solidColor ?? light, -12 + j * 4, -5 + (j % 2) * 2, 2);
  }
  const torso = lean - 5;
  // Far sleeve braces the body even when the sword is behind the fighter.
  if (!brace) {
    const elbow = lean + (hx > 0 ? -7 : 6);
    line(c, ink, lean - 3, -19 + bob, elbow - 2, -14 + bob, 5);
    box(c, p[1], elbow - 1, -16 + bob, 4, 5);
    box(c, solidColor ?? "#ed956d", elbow, -12 + bob, 3, 2);
  }
  line(c, ink, torso - 1, -20 + bob, -6, -16 + bob * 0.65, 12);
  line(c, p[0], torso, -19 + bob, -5, -16 + bob * 0.65, 10);
  line(c, p[1], torso + 2, -19 + bob, -3, -15 + bob * 0.65, 7);
  line(c, p[3], lean - 4, -19 + bob, 2, -13 + bob * 0.7, 2);
  line(c, p[2], lean + 4, -19 + bob, -2, -12 + bob * 0.7, 2);
  box(c, ink, -6, -12 + bob * 0.65, 12, 4);
  box(c, id === 1 ? p[1] : p[2], -5, -11 + bob * 0.65, 10, 2);
  box(c, solidColor ?? gold, 2, -11 + bob * 0.65, 2, 2);
  if (costume === 1) box(c, p[2], -7, -13 + bob, 14, 2);
  else if (costume === 2) {
    line(c, p[3], -7, -17 + bob, -2, -11 + bob, 3);
    box(c, p[2], 3, -15 + bob, 4, 3);
  } else if (costume === 3) {
    line(c, p[0], -11, -16 + bob, 7, -19 + bob, 4);
    box(c, p[2], -8, -14 + bob, 5, 2);
  }
  c.save();
  c.translate(lean, -18 + bob);
  if (id === 9) {
    // Weathered black feather mantle and the long, angular beak of his mask.
    line(c, ink, -8, -9, -11, 5, 6);
    line(c, p[1], -7, -8, -10, 4, 3);
    line(c, gold, -7, -6, -9, 1, 1);
    line(c, ink, -1, -7, -4, 7, 4);
    line(c, gold, 0, -6, -2, 1, 1);
    line(c, ink, 5, -12, 14, -10, 4);
    line(c, p[2], 7, -12, 14, -10, 2);
    box(c, "#781f2a", -8, -1, 2, 2);
    box(c, solidColor ?? "#59a78f", 6, 2, 2, 2);
  } else if (id === 3) {
    // Kaede's high tied hair and brow crest.
    line(c, ink, 3, -13, 10, -21, 5);
    line(c, p[5], 5, -14, 11, -22, 3);
    box(c, p[2], -4, -14, 9, 2);
  } else if (id === 4) {
    // Nami's short hood and side ties.
    line(c, ink, -9, -6, -12, 4, 4);
    line(c, p[1], -10, -7, -13, 3, 2);
    box(c, p[3], -7, -15, 13, 2);
  } else if (id === 5) {
    // Tsubame's three-piece feather comb.
    for (let k = 0; k < 3; k++) {
      line(c, ink, -3 + k * 4, -13, -7 + k * 7, -23, 3);
      box(c, p[2], -8 + k * 7, -24, 3, 2);
    }
  } else if (id === 6) {
    // Daigo's squared lacquered forehead guard.
    box(c, ink, -8, -15, 16, 5);
    box(c, p[1], -7, -15, 14, 3);
    box(c, gold, -1, -14, 3, 2);
  }
  head(c, id, p, solidColor);
  c.restore();
  if (id !== 1) box(c, p[2], lean - 5, -19 + bob, 10, 2);
  if (id === 0) {
    line(c, p[3], lean - 6, -20 + bob, lean - 4, -23 + bob);
    box(c, gold, lean - 6, -22 + bob, 2, 2);
  }
  if (id === 1) {
    line(c, p[0], lean - 7, -11 + bob * 0.65, lean - 9, -6 + bob * 0.65, 3);
    box(c, p[3], lean - 8, -10 + bob * 0.65, 3);
  }
  if (id === 2) {
    line(c, p[1], lean - 7, -15 + bob, lean - 10, -9 + bob, 3);
    line(c, p[2], lean - 7, -15 + bob, lean - 10, -9 + bob);
  }
  if (brace) {
    const rise = max(0, (t - 12) / 8);
    const palm = 19 - rise * 10, floor = -4 - rise * 9;
    const ax = lean + 1, ay = -19 + bob;
    const ex = (ax + palm) / 2 + 2, ey = (ay + floor) / 2 - 1;
    line(c, ink, ax - 2, ay - 2, ex - 2, ey - 2, 6);
    line(c, ink, ex - 2, ey - 2, palm - 2, floor - 2, 5);
    line(c, p[1], ax - 1, ay - 1, ex - 1, ey - 1, 4);
    line(c, p[2], ex - 1, ey - 1, palm - 1, floor - 1, 3);
    box(c, ink, palm - 2, floor - 1, 8, 4);
    box(c, "#ffbd89", palm - 1, floor, 5, 2);
    for (let k = 0; k < 3; k++) box(c, "#ed956d", palm + k * 2, floor + 2);
    if (t < 12) impact(c, t, palm, p[2]);
  }
  if (perfect && id === 0) impact(c, t - 20, 14, p[2]);
  if (perfect && id === 8) impact(c, t - 16, 11, gold);
  if (s !== "ko") {
    const ux = (hx + lean - 4) * 0.5,
      uy = (hy - 18 + bob) * 0.5 + 3;
    line(c, ink, lean - 6, -20 + bob, ux - 3, uy - 3, 6);
    line(c, ink, ux - 2, uy - 2, hx - 2, hy - 2, 5);
    line(c, p[1], lean - 5, -19 + bob, ux - 2, uy - 2, 4);
    line(c, p[2], ux - 1, uy - 1, hx - 1, hy - 1, 3);
  }
  c.restore();
  if (id === 9 && entranceFrame !== undefined && entranceFrame < 80) {
    line(c, ink, 5, -12, 14, -23, 4);
    line(c, gold, 6, -13, 15, -24, 1);
  } else if (id === 9 && entranceFrame !== undefined && entranceFrame < 120) {
    const blend = Math.max(0, Math.min(1, (entranceFrame - 80) / 40));
    const hx = f.blade.hand.x, hy = f.blade.hand.y;
    line(c, ink, hx - 9 * (1 - blend), hy + 8 * (1 - blend), f.blade.tip.x, f.blade.tip.y, 3);
    line(c, blend > .5 ? gold : "#6e665b", hx - 9 * (1 - blend), hy + 8 * (1 - blend), f.blade.tip.x, f.blade.tip.y, 1);
  } else if (s === "ko") {
    c.save();
    c.globalAlpha *= .32 * max(0, 1 - max(0, t - 48) / 42);
    c.translate(0, y - f.y);
    blade(c, f, p);
    c.restore();
  } else blade(c, f, p);
  if (galePlant) {
    // Foreground arm reaches to the floor, clearly separating this landing pose.
    c.save();
    c.translate(x, y);
    c.scale(face, 1);
    line(c, ink, 2, -17, 9, -9, 7);
    line(c, ink, 9, -9, 19, -1, 6);
    line(c, p[1], 3, -17, 9, -9, 4);
    line(c, p[2], 9, -9, 18, -2, 3);
    box(c, ink, 16, -3, 6, 4);
    box(c, galeColor, 18, -3, 4, 2);
    line(c, galeColor, 8, 2, 23, 2, 2);
    line(c, galeColor, 12, 4, 20, 4, 1);
    c.restore();
  }
  if (s === "paralyzed") {
    if (breakArmorActive(f)) {
      // The gold segments disappear as soon as the victim can be launched.
      for (let j = 0; j < 8; j++) {
        const a = j * Math.PI / 4;
        for (let k = -4; k <= 4; k++) {
          const angle = a + k * .06;
          box(c, k === 0 ? light : gold, x + 23*cos(angle), y - 15 + 23*sin(angle), 2, 2);
        }
      }
    }
    const phase = Math.floor(f.broken / 2);
    for (let j = 0; j < 5; j++) {
      const side = (j + phase) % 2 ? 1 : -1;
      const px = x + side * (5 + (phase * 7 + j * 3) % 10);
      const py = y - 36 + (phase * 11 + j * 7) % 30;
      line(c, "#9774ff", px, py, px - side * 4, py + 4, 2);
      line(c, light, px - side * 4, py + 4, px + side, py + 3);
      line(c, aqua, px + side, py + 3, px - side * 3, py + 8);
      box(c, light, px + side * 3, py, 2, 2);
    }
  }
  if (f.electric) {
    for (let j=0; j<4; j++) {
      let a = time*.013 + j*Math.PI/2;
      let px=x+shieldRadius*cos(a), py=y-15+shieldRadius*sin(a);
      for(let k=1;k<=6;k++){
        a+=.16;
        const radius=shieldRadius + (k%2 ? 3 : -2);
        const nx=x+radius*cos(a), ny=y-15+radius*sin(a);
        line(c,"#5986ff",px,py,nx,ny,3);
        line(c,k%2 ? light : "#fff49e",px,py,nx,ny);
        px=nx; py=ny;
      }
    }
  }
  if (guard) {
    const tint = f.id === 9 ? "#000000" : f.shield < 25 ? red : aqua;
    if (f.id === 9) ring(c, "#ddd5bf", x, y - 15, shieldRadius + 1);
    disc(c, tint + (f.id === 9 ? "78" : "30"), x, y - 15, shieldRadius);
    ring(c, tint, x, y - 15, shieldRadius);
    for (let i = 0; i < 12; i++) {
      const a = 3.56 + i * 0.05;
      box(c, light, x + 18 * cos(a), y - 15 + 18 * sin(a), 2, 2);
    }
  }
}
export function geometry(c: C, f: Fighter) {
  const { blade: b, previous: l } = f;
  for (const h of hurt(f)) {
    disc(c, "#9bff7380", h.x, h.y, r(h.r));
    ring(c, "#b3ff96", h.x, h.y, r(h.r));
  }
  if (f.state === "shield") ring(c, f.id === 9 ? "#000000" : aqua, f.x, f.y - 15, shieldRadius, 2);
  if ((f.id === 7 || f.id === 9) && f.state === "dash" && f.move === "gale" && f.t >= rules.galeForce.activeFirst - 1 && f.t < rules.galeForce.activeLast && !f.galeHit) {
    const old = galeShoulder(f, f.x - f.vx, f.y - (f.platform < 0 ? f.vy : 0), f.face, false);
    const now = galeShoulder(f);
    line(c, "#31d98444", old.hand.x, old.hand.y, old.tip.x, old.tip.y, 17);
    line(c, "#31d98444", now.hand.x, now.hand.y, now.tip.x, now.tip.y, 17);
    line(c, "#31d984", now.hand.x, now.hand.y, now.tip.x, now.tip.y, 3);
    box(c, "#c2fff2", now.tip.x - 1, now.tip.y - 2, 3, 4);
  }
  if(b.active){
    // Fill once to avoid the opaque stripes of overlapping sample circles.
    c.save()
    c.beginPath()
    for(const p of [l.hand,l.tip,b.tip,b.hand])c.lineTo(p.x,p.y)
    c.closePath()
    c.lineJoin="round"
    c.lineWidth=bladeRadius*2
    c.fillStyle=c.strokeStyle="#ff465a55"
    c.fill();c.stroke();c.restore()
  }
  line(c, "#e1a4ff", l.hand.x, l.hand.y, l.tip.x, l.tip.y);
  for (let j = 0; j <= bladeLength; j++) {
    const u = j / bladeLength;
    const col = u < 0.35 ? red : u < 0.75 ? gold : aqua;
    box(
      c,
      col,
      b.hand.x + (b.tip.x - b.hand.x) * u - 1,
      b.hand.y + (b.tip.y - b.hand.y) * u - 1,
      3,
      b.active ? 4 : 2,
    );
  }
  if (f.state === "hit") {
    const arrow = (dx: number, dy: number, col: string) => {
      const x = f.x + dx * 33,
        y = f.y - 15 + dy * 33;
      line(c, col, f.x, f.y - 15, x, y, 2);
      for (const d of [-1, 1])
        line(c, col, x, y, x - dx * 5 + dy * d * 3, y - dy * 5 - dx * d * 3, 2);
    };
    arrow(f.nx, f.ny, red);
    const speed = Math.hypot(f.vx, f.vy);
    if (speed) arrow(f.vx / speed, f.vy / speed, light);
  }
}
