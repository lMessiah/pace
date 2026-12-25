import { moves, rules } from "../shared/sim";
import type { Game, Fighter } from "../shared/api";
type C = CanvasRenderingContext2D;
const ink = "#20182c",
  light = "#fff4cd",
  gold = "#ffd566",
  aqua = "#8eebef",
  red = "#ff7251";
const { abs, round: r, sin, cos, min, max, floor } = Math;
function box(c: C, col: string, x: number, y: number, w = 1, h = 1) {
  c.fillStyle = col;
  c.fillRect(r(x), r(y), r(w), r(h));
}
function line(
  c: C,
  col: string,
  x: number,
  y: number,
  X: number,
  Y: number,
  w = 1,
) {
  const n = max(1, abs(r(X - x)), abs(r(Y - y)));
  for (let i = 0; i <= n; i++)
    box(c, col, x + ((X - x) * i) / n, y + ((Y - y) * i) / n, w, w);
}
function disc(c: C, col: string, x: number, y: number, R: number, h = R) {
  for (let j = -h; j <= h; j++) {
    const a = r(R * Math.sqrt(1 - (j / h) ** 2));
    box(c, col, x - a, y + j, 2 * a + 1);
  }
}
let backdrop: HTMLCanvasElement;
function terrace() {
  const b = document.createElement("canvas");
  b.width = 480;
  b.height = 270;
  const c = b.getContext("2d")!;
  let s = 2921;
  const rand = (n: number) =>
    floor(((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296) * n);
  const sky = [
    "#393450",
    "#483857",
    "#593d60",
    "#774665",
    "#99536a",
    "#b75d69",
    "#cf6566",
    "#e97664",
    "#f18764",
    "#fc996a",
    "#ffaf70",
    "#ffbf75",
    "#ffd482",
    "#ffe391",
    "#ffe9ac",
  ];
  sky.forEach((v, i) => {
    box(c, v, 0, i * 11, 480, 108);
    if (i)
      for (let k = 0; k < 50; k++)
        box(c, v, rand(480), i * 11 - rand(3), rand(12));
  });
  for (let i = 0; i < 80; i++) {
    const y = 30 + rand(103),
      x = rand(500) - 20;
    const body = sky[floor(y / 11) - 2],
      shine = sky[floor(y / 11) + 2];
    for (let j = 0; j < 7; j++) {
      const u = x + rand(45),
        h = 1 + rand(6),
        w = rand(33);
      box(c, body, u, y - h, w, h);
      box(c, shine, u - 4, y, w + 4);
    }
  }
  disc(c, "#ffe7a0", 240, 133, 30);
  disc(c, "#fff6bb", 240, 133, 27);
  disc(c, "#ffface", 240, 133, 24);
  for (let i = 0; i < 9; i++)
    box(c, "#ffe193", 200 + rand(64), 134 + rand(19), rand(55));
  // Broken ridgelines with sun-facing facets
  for (let l = 0; l < 3; l++) {
    const d = ["#eb8b65", "#c3655c", "#88435a"][l],
      h = ["#f9a469", "#d87760", "#ac5359"][l];
    let noise = 0,
      last = 0;
    for (let x = 0; x < 480; x++) {
      noise = noise * 0.94 + rand(3) - 1;
      const y = r(
        154 +
          l * 12 -
          abs(x - 240) * 0.19 +
          8 * sin(x * 0.05 + l * 19) +
          3 * sin(x * 0.137) +
          noise,
      );
      box(c, d, x, y, 1, 206 - y);
      if ((last - y) * (x - 240) > 0)
        for (let n = 0; n < rand(17); n++)
          box(c, h, x + Math.sign(240 - x) * n, y + n, 1, rand(4) + 1);
      last = y;
    }
  }
  box(c, "#ec8969", 0, 166, 480, 45);
  for (let j = 0; j < 250; j++)
    box(
      c,
      ["#ffd67d", "#ffac67", "#c66660"][rand(3)],
      rand(480),
      166 + rand(37),
      3 + rand(32),
    );
  for (let j = 0; j < 98; j++)
    box(c, "#ffea94", 203 + rand(58), 166 + rand(34), rand(33));
  for (const side of [0, 1]) {
    c.save();
    if (side) {
      c.translate(480, 0);
      c.scale(-1, 1);
    }
    const ridge = "#653452";
    for (let x = 0; x < 225; x++) {
      const y =
        131 + x * 0.24 + max(0, x - 187) * 0.79 + sin(x * 0.057) * 4 + rand(4);
      box(c, ridge, x, y, 1, 210 - y);
      if (rand(4) == 1) {
        const h = rand(12);
        for (let j = 0; j < h; j++) {
          const a = floor(j / 3);
          box(c, ridge, x - a, y - h + j, 1 + 2 * a, 2);
        }
      }
    }
    const tower = (x: number, y: number, n: number) => {
      box(c, ridge, x - 5, y, 11, 174 - y);
      for (let j = 0; j < n; j++) {
        let Y = y - 8 * j,
          w = 13 - j;
        box(c, ridge, x - 6, Y - 6, 13, 8);
        for (let a = -4; a <= 4; a += 4) box(c, "#ffa166", x + a, Y - 3, 1, 2);
        for (let k = -w; k <= w; k++)
          box(
            c,
            ridge,
            x + k,
            Y - 10 + min(5, floor(abs(k) * 0.57)) - (abs(k) == w ? 2 : 0),
            1,
            abs(k) == w ? 2 : 3,
          );
      }
      line(c, ridge, x, y - n * 8, x, y - n * 8 - 11);
    };
    if (side) {
      tower(115, 150, 4);
      tower(85, 148, 1);
      tower(143, 161, 1);
    } else tower(125, 158, 2);
    // gnarled maple limbs
    function branch(
      x: number,
      y: number,
      len: number,
      angle: number,
      n: number,
    ) {
      const X = r(x + len * cos(angle)),
        Y = r(y + len * sin(angle));
      line(c, ink, x, y, X, Y, 1 + n * n * 0.7);
      line(c, "#643046", x, y, X, Y, n);
      if (n > 1) {
        branch(X, Y, len * 0.75, angle + 0.51, n - 1);
        branch(X, Y, len * 0.8, angle - 0.48, n - 1);
        branch(X, Y, len * 0.66, angle + 0.12, n - 1);
      } else {
        for (let k = 0; k < 22; k++) {
          const u = X + rand(44) - 22,
            v = Y + rand(22) - 15,
            w = 2 + rand(15);
          box(c, "#b64437", u, v, w, 5);
          box(c, k % 2 ? "#702539" : "#8f2936", u - 2, v, w, 4);
          box(c, "#481c34", u + 2, v - 3, w, 4);
          box(c, "#ff773a", u + rand(w), v + rand(8), rand(5), 2);
        }
      }
    }
    branch(-17, 201, 57, side ? -1.35 : -1.19, 4);
    branch(0, 191, 40, -0.88, 3);
    for (let x = 0; x < 140; x++)
      box(c, "#36233b", x, 181 + sin(x / 12) * 3 + rand(10) + x * 0.16, 1, 31);
    for (let j = 0; j < 400; j++)
      box(
        c,
        ["#76263b", "#b3433f", "#49243b"][rand(3)],
        rand(80),
        192 + rand(16),
        rand(7),
        rand(4),
      );
    // stone lantern
    const x = 27;
    for (let j = 0; j < 3; j++) {
      disc(c, "#ff87351f", x, 176, 25 - j * 6);
    }
    box(c, ink, x - 4, 181, 9, 27);
    box(c, "#694054", x + 2, 181, 2, 27);
    box(c, ink, x - 8, 168, 17, 17);
    box(c, "#fa6434", x - 6, 170, 13, 12);
    box(c, gold, x - 5, 171, 11, 10);
    box(c, light, x - 3, 172, 7, 8);
    box(c, "#913033", x, 169, 1, 14);
    box(c, "#913033", x - 7, 175, 15);
    for (let i = 0; i < 7; i++) box(c, ink, x - 2 * i, 162 + i, 1 + 4 * i, 2);
    box(c, ink, x - 2, 159, 5, 4);
    box(c, ink, x - 10, 184, 21, 3);
    box(c, ink, x - 8, 201, 17, 7);
    c.restore();
  }
  for (let i = 0; i < 580; i++) {
    const x = rand(480),
      y = 208 - rand(6) - floor(abs(x - 240) / 16);
    box(c, "#48223a", x, y, 4, 210 - y);
    box(c, "#9d4248", x, y, 3);
  }
  // platform
  box(c, ink, 0, 208, 480, 62);
  for (let y = 208; y < 270; y += 13) {
    for (let x = -rand(40); x < 480;) {
      const w = 28 + rand(27);
      const j = (y - 208) / 13;
      box(
        c,
        ["#75434c", "#452d40", "#302238", "#2c1f33", "#281d31"][j],
        x,
        y,
        w - 1,
        12,
      );
      box(c, j ? "#533049" : "#ffb468", x + 1, y, w - 3);
      if (!j) {
        box(c, "#c96b50", x, y + 1, w - 1, 3);
        box(c, "#341e30", x, y + 6, w - 1, 2);
      }
      for (let i = 0; i < 10; i++)
        box(
          c,
          i % 2 ? "#190e262b" : "#ffc08318",
          x + rand(w - 6),
          y + rand(11),
          rand(7),
          2,
        );
      x += w;
    }
  }
  for (let i = 0; i < 200; i++) {
    const x = rand(480);
    if (abs(240 - x) > rand(260))
      box(
        c,
        ["#cc5240", "#f28038", "#9a3934"][rand(3)],
        x,
        206 + rand(13),
        1 + rand(5),
        rand(3),
      );
  }
  return b;
}
const colors = [
  ["#ff4a30", "#9f2431", "#fff0ba", "#cca17a"],
  ["#4bd6f0", "#2478a3", "#fcce51", "#f28132"],
  ["#7a8ce0", "#404677", "#b5dded", "#6470a0"],
  ["#ffab25", "#be4622", "#ee5439", "#952132"],
  ["#f34596", "#9a2776", "#dfafff", "#9055cf"],
  ["#9de049", "#317859", "#f9d567", "#bb7431"],
];
const altColors = ["#60fff5", "#1e86c8", "#f4faff", "#789fd2"];
const hair = [
  [
    "   #   ##  #",
    "  #c###cc##c#",
    " ##ccccccccc#",
    "#cccccccccccc#",
    " ##dccdccdcc#",
    " #ddcd#dc##d#",
    " #dd## d#  #",
    "  ##   #",
  ],
  [
    "      ########",
    "    ##cccccc#",
    "  ##ccccddd#",
    " #ccccd########",
    " #ccd##aaaaaaa#",
    " #dd#bbbaaaa##",
    " #d#bbb#####",
    " ##",
  ],
  [
    "   ########",
    "  #dccccccc#",
    " #dddccccccc#",
    " #dddccdcdcc#",
    "#dddddddddddd#",
    "#ddcccccccccc#",
    "#dd#    ##  #",
    "#dd#    ##  #",
    " ##     ##",
  ],
  [
    "#          #",
    "#c#########c#",
    "#cc#dddddd#c#",
    " #cc#cccc#cc#",
    " #dcc#cc#cc#",
    " #ddddddddd#",
    " #dd#cccccc#",
    " #d# #######",
    " ##",
  ],
  [
    " #         #",
    " #c#     #c#",
    " #dc#####cc#",
    " #dcccccccc#",
    "#ddccccccccd#",
    "#ddddccccddd#",
    "#d#dd#cc#dd#",
    "#d# # ## ##",
    "#d#",
    " #",
  ],
  [
    "       #",
    "      #a#",
    "    ##cdd##",
    "  ##cccccdd##",
    " #ccccccccccd#",
    "##cccddccdddd##",
    "#ddddddddddddd#",
    "  ####ab#####",
    "    ##ab#",
  ],
];
function head(c: C, id: number, p: string[]) {
  box(c, ink, -5, -11, 11, 11);
  box(c, ink, 6, -9, 1, 7);
  box(c, "#503447", -3, -7, 9, 4);

  hair[id].forEach((row, j) =>
    [...row].forEach((s, i) => {
      if (s != " ")
        box(c, [ink, ...p]["#abcd".indexOf(s)], i - (id === 5 ? 7 : 6), j - 13);
    }),
  );
  box(c, light, 0, -5, 2, 2);
  box(c, light, 5, -5, 1, 2);
  box(c, p[1], -6, -2, 12, 3);
  box(c, p[0], -3, -2, 9, 2);
  box(c, p[2], 4, -2, 2);
  if (id === 2) box(c, p[3], 2, -7, 2, 6);
  if (id === 3) box(c, p[2], -5, -6, 2, 5);
  if (id === 4) box(c, p[0], -2, -7, 2);
  if (id === 5) box(c, p[0], -3, -6, 2, 5);
}
export function portrait(c: C, id: number, alt: boolean) {
  const p = alt ? altColors : colors[id];
  c.save();
  box(c, ink, 0, 0, 32, 32);
  c.translate(16, 28);
  c.scale(2, 2);
  box(c, p[1], -7, 1, 13, 2);
  head(c, id, p);
  c.restore();
}
const floorY = 208;
export function drawFighter(
  c: C,
  f: Fighter,
  time: number,
  alt: boolean,
  boxes: boolean,
) {
  const { id, state: s, t, face } = f,
    p = alt ? altColors : colors[id];
  const walk = s === "walk" || s === "sprint",
    fast = s === "sprint" || s === "dash",
    hit = s === "hit";
  const stride = walk ? r(4 * sin(t * (fast ? 0.7 : 0.45))) : 0;
  const bob = walk
    ? -abs(stride) * 0.5
    : s === "idle"
      ? r(sin(time / (180 + id * 23) + id))
      : 0;
  const lean = fast ? 6 : hit ? -5 : s === "finish" ? 5 : s === "sword" ? 2 : 0;
  const guard = s === "shield" || s === "raise" || s === "release";
  c.save();
  c.translate(r(f.x), floorY);
  c.scale(face, 1);
  disc(c, "#29172999", 0, 0, 14, 2);
  if (s === "victory") {
    const lift = r(2 * sin(time / 240));
    line(c, ink, 10, -23, 18, -43 + lift, 4);
    line(c, light, 11, -23, 19, -43 + lift, 2);
    line(c, gold, 6, -30, 18, -26, 2);
  }
  if (s === "dash" || hit)
    for (let k = 0; k < 6; k++)
      box(
        c,
        p[k % 2],
        (hit ? 1 : -1) * (8 + ((k * 29 + t * 7) % 27)),
        -5 - k * 3,
        9 + k,
      );
  if (s === "ko") {
    c.translate(-14, -6);
    c.rotate(Math.PI / 2);
  }
  // wrapped boots, billowing scarf and tunic
  for (const a of [-1, 1]) {
    const x = a * (4 + stride + (fast ? 3 : 0));
    line(c, ink, x, -5, a * 2, -10, 5);
    box(c, ink, x - 1, -3, 7, 3);
    box(c, p[1], x, -4, 4, 2);
    box(c, p[3], x + 1, -2, 4);
  }
  c.translate(0, r(bob) + (fast ? 3 : guard ? 1 : 0));
  for (let i = 0; i < 17; i++) {
    const y =
      -18 + r(2 * sin(time / 135 + i * 0.37 + id)) + (fast ? 0 : 0.32 * i);
    box(c, ink, lean - i - 2, y - 1, 2, 6 - i * 0.12);
    box(c, p[i > 9 ? 1 : 0], lean - i - 2, y, 2, 4 - i * 0.12);
  }
  line(c, ink, -6, -12, lean - 6, -18, 12);
  box(c, ink, -7, -11, 14, 4);
  line(c, p[1], -5, -12, lean - 5, -18, 9);
  box(c, p[0], -5, -11, 11, 4);
  box(c, p[2], 0, -11, 2, 4);
  if (id === 1) line(c, p[2], -3, -10, 5, -7);
  if (id === 2) {
    box(c, p[3], -8, -10, 16, 4);
    box(c, p[2], -7, -9, 14);
  }
  if (id === 3) box(c, p[3], 0, -10, 6, 3);
  if (id === 4) line(c, p[1], -6, -10, -9, -5, 3);
  if (id === 5) box(c, p[2], -4, -9, 10);
  box(c, ink, -6, -12, 12, 2);
  box(c, gold, 2, -12, 2, 2);
  c.save();
  c.translate(lean, -19 + (id === 5 ? 1 : 0));
  head(c, id, p);
  c.restore();
  c.translate(0, -15);
  const clash = s === "clank" || s === "finish",
    w = clash ? f.weapon : s;
  const sword = w === "sword",
    spear = w === "spear",
    hook = w === "hook",
    bow = s === "bow" || s === "fire";
  let x = lean + 5,
    y = 0;
  if (sword || spear || hook) {
    const start = moves[w].startup + 1,
      n = moves[w].active;
    const a = t - start,
      reach = moves[w].range;
    const amt = clash
      ? 1
      : a < 0
        ? 0
        : max(0, 1 - max(0, a - n + 1) / (hook ? 13 : 7));
    const startupReach = spear
      ? 8 + max(0, (t / start) * 15)
      : hook
        ? 8 + (t / start) * 10
        : 8;
    const tip = r(a < 0 && !clash ? startupReach : 8 + (reach - 8) * amt);
    x = r(-3 + 12 * amt);
    y = a < 0 && !clash ? -3 : 0;
    if (sword) {
      const flip = f.combo == 2 ? -1 : 1,
        yy = flip * (a < 0 && !clash ? -21 : 12 * (1 - amt));
      if (amt === 1) {
        for (let i = 0; i < 18; i++) {
          const u = tip - 14 + r(Math.sqrt(289 - i * i) * 0.85);
          box(c, f.combo === 3 ? gold : aqua, u, -flip * i, 4, 2);
          box(c, light, u + 2, -flip * i, 2, 2);
        }
      }
      line(c, ink, x - 1, y - 2, tip, yy - 2, 4);
      line(c, aqua, x, y - 1, tip, yy - 1, 2);
      line(c, light, x, y - 1, tip, yy - 1);
      box(c, gold, x + 2, y - 4, 2, 9);
    } else if (spear) {
      line(c, ink, tip - 60, y - 1, tip - 4, y - 1, 4);
      box(c, gold, tip - 60, y, 57);
      for (let i = 0; i < 10; i++)
        box(
          c,
          i > 4 ? light : aqua,
          tip - i,
          y - floor(i / 3),
          1,
          1 + 2 * floor(i / 3),
        );
      box(c, red, tip - 12, y - 2, 3, 7);
    } else {
      for (let i = x; i < tip - 5; i += 4) {
        box(c, ink, i, y - 2, 5, 4);
        box(c, gold, i, y - 1, 3, 2);
      }
      for (const d of [-1, 1]) {
        line(c, light, tip - 7, y, tip - 1, y + d * 4, 2);
        line(c, gold, tip - 1, y + d * 4, tip - 1, y + d, 2);
      }
    }
  } else if (guard) {
    x = 5;
    const u = f.extent || 10,
      h = s === "raise" ? 7 : 15;
    for (let i = -h; i <= h; i++) {
      const z = u - r(i * i * 0.025);
      box(c, ink, z - 5, i, 6);
      box(c, aqua, z - 3, i, 3);
      box(c, light, z - 1, i);
    }
    disc(c, gold, u - 4, 0, 3);
  } else if (bow) {
    x = 8;
    const z = s === "fire" ? 11 : 5 - f.charge * 0.2;
    for (const d of [-1, 1]) {
      line(c, light, z, 0, 7, 13 * d);
      line(c, gold, 7, 13 * d, 12, 6 * d, 2);
      line(c, gold, 12, 6 * d, 12, 0, 2);
    }
    if (s === "bow") {
      line(c, light, z, 0, 17, 0);
      box(c, ink, -13, -25, 26, 4);
      box(
        c,
        f.charge >= rules.bow.max ? gold : red,
        -12,
        -24,
        (24 * f.charge) / rules.bow.max,
        2,
      );
    }
  } else if (s === "catch" || s === "victory" || s === "tech") {
    x = 10;
    y = -12;
    disc(c, gold, x, y, 3);
  } else {
    x = -3 - stride;
    y = 4;
  }
  line(c, ink, lean - 6, -2, x - 2, y - 2, 6);
  line(c, p[3], lean - 5, -1, x - 1, y - 1, 4);
  box(c, p[2], lean - 5, -1, 5, 2);
  box(c, light, x - 1, y - 1, 3, 2);
  c.restore();
  if (boxes) {
    box(c, "#93ff9088", f.x - 6, 176, 12, 32);
    if (f.range) box(c, "#ff334c99", f.x, 189, f.face * f.range, 8);
    if (guard) box(c, "#44e8ff99", f.x, 179, f.face * f.extent, 28);
  }
}
const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-+!_";
const glyphs = [
  "25755",
  "65656",
  "34443",
  "65556",
  "74647",
  "74644",
  "34553",
  "55755",
  "72227",
  "11152",
  "55655",
  "44447",
  "57755",
  "57775",
  "75557",
  "65644",
  "25573",
  "65655",
  "74217",
  "72222",
  "55557",
  "55552",
  "55775",
  "55255",
  "55222",
  "71247",
  "75557",
  "26227",
  "71747",
  "71717",
  "55711",
  "74717",
  "74757",
  "71111",
  "75757",
  "75717",
  "00700",
  "02720",
  "22202",
  "00007",
];
function text(
  c: C,
  msg: string,
  x: number,
  y: number,
  col = light,
  size = 1,
  anchor = 0.5,
) {
  x -= r((msg.length * 4 - 1) * size * anchor);
  for (const char of msg.toUpperCase()) {
    const bits = glyphs[alphabet.indexOf(char)];
    if (bits)
      for (let j = 0; j < 5; j++)
        for (let i = 0; i < 3; i++)
          if (+bits[j] & (4 >> i))
            box(c, col, x + size * i, y + size * j, size, size);
    x += size * 4;
  }
}
let panel: C | undefined,
  hudKey = "";
function hud(c: C, g: Game, names: string[]) {
  if (!panel) {
    const layer = document.createElement("canvas");
    layer.width = 480;
    layer.height = 116;
    panel = layer.getContext("2d")!;
  }
  const key = [
    names,
    g.phase,
    g.winner,
    g.wins,
    g.training,
    Math.ceil(g.timer / 60),
    Math.ceil(g.wait / 60),
    g.p[0].state === "clank",
    ...g.p.flatMap((f) => [
      f.id,
      f.hp,
      Math.round((166 * f.shield) / f.maxShield),
      Math.ceil(f.broken / 60),
      f.ammo,
      f.weapon,
    ]),
  ].join("|");
  if (hudKey !== key) {
    panel.clearRect(0, 0, 480, 116);
    paintHud(panel, g, names);
    hudKey = key;
  }
  c.drawImage(panel.canvas, 0, 0);
}
function paintHud(c: C, g: Game, names: string[]) {
  g.p.forEach((f, i) => {
    const alt = !!i && f.id === g.p[0].id;
    c.save();
    if (i) {
      c.translate(480, 0);
      c.scale(-1, 1);
    }
    box(c, ink, 10, 9, 204, 36);
    box(c, ink, 43, 44, 74, 10);
    c.save();
    c.translate(12, 11);
    portrait(c, f.id, alt);
    c.restore();
    box(c, "#723441", 45, 23, 166, 10);
    box(c, f.hp < 25 ? red : gold, 45, 23, 1.66 * f.hp, 10);
    box(c, light, 45, 23, 1.66 * f.hp, 2);
    box(c, "#493852", 45, 36, 166, 5);
    box(c, aqua, 45, 36, (166 * f.shield) / f.maxShield, 5);
    for (let j = 0; j < 2; j++)
      disc(c, g.wins[i] > j ? gold : "#61374a", 207 - j * 10, 16, 3);
    for (let j = 0; j < min(6, f.ammo); j++) {
      const x = 47 + j * 6;
      box(c, light, x, 46, 1, 7);
      box(c, light, x - 1, 47, 3);
    }
    c.restore();
    const start = (x: number) => (i ? 480 - x : x);
    text(c, names[i].slice(0, 16), start(45), 12, light, 2, i);
    text(c, "" + f.hp, start(181), 14, gold);
    text(
      c,
      f.broken ? "BREAK " + Math.ceil(f.broken / 60) : f.weapon || "",
      start(100),
      47,
      f.broken ? red : light,
    );
  });
  box(c, ink, 216, 9, 48, 36);
  text(
    c,
    g.training ? "--" : g.timer ? String(Math.ceil(g.timer / 60)) : "SD",
    240,
    17,
    g.timer > 600 ? light : red,
    4,
  );
  let m =
    g.phase === "intro"
      ? "ROUND " + (g.wins[0] + g.wins[1] + 1) + "   " + Math.ceil(g.wait / 60)
      : g.phase === "end" || g.phase === "over"
        ? g.winner < 0
          ? "DRAW - REPLAY"
          : names[g.winner].slice(0, 16) + " WINS"
        : g.p[0].state === "clank"
          ? "CLANK!  ATTACK!"
          : "";
  if (m) {
    box(c, ink, 234 - 4 * m.length, 87, 12 + 8 * m.length, 22);
    text(c, m, 240, 93, gold, 2);
  }
}
type FX = { tick: number; x: number; type: string };
let effects: FX[] = [],
  lastTick = -1;
export function resetEffects() {
  effects = [];
  lastTick = -1;
}
// Collect every simulation event, even when several ticks share one paint.
export function captureEffects(g: Game, displayTick = g.tick) {
  if (g.tick <= lastTick) return;
  lastTick = g.tick;
  for (const e of g.events) effects.push({ ...e, tick: displayTick });
}
export function scene(
  c: C,
  g: Game,
  time: number,
  names: string[],
  reduced: boolean,
  boxes: boolean,
  preview: boolean,
) {
  backdrop ??= terrace();
  if (reduced) time = 0;
  if (preview) resetEffects();
  else effects = effects.filter((e) => g.tick - e.tick < 28);
  c.save();
  if (g.stop && !reduced) c.translate((g.stop % 2) * 2 - 1, 0);
  c.drawImage(backdrop, 0, 0);
  for (let i = 0; i < 23; i++) {
    const x = (time * 0.014 + i * 93 + sin(time * 0.001 + i) * 6) % 480,
      y = (time * 0.009 + i * 57) % 204;
    box(c, i % 2 ? gold : "#e95033", x, y, (i % 3) + 1, (i % 2) + 1);
  }
  const draw = (i: number) =>
    drawFighter(c, g.p[i], time, !!i && g.p[i].id === g.p[0].id, boxes);
  const rear = ["ko", "hit", "tech"].includes(g.p[1].state) ? 1 : 0;
  draw(rear);
  draw(1 - rear);
  for (const a of g.arrows) {
    const d = Math.sign(a.v);
    box(c, ink, a.x, 190, -d * 17, 3);
    box(c, gold, a.x, 191, -d * 20);
    line(c, light, a.x, 191, a.x - 4 * d, 188);
    line(c, light, a.x, 191, a.x - 4 * d, 194);
  }
  for (const e of effects) {
    const n = g.tick - e.tick,
      { x, type } = e,
      col = ["tech", "block", "catch"].includes(type)
        ? aqua
        : type === "break"
          ? red
          : gold;
    const label = (
      {
        catch: "+1",
        tech: "TECH",
        combo: "TRIPLE",
        break: "BREAK",
        finish: "COUNTER",
      } as Record<string, string>
    )[type];
    if (n < 0) continue;
    if (label) {
      const y = 144 - (reduced ? 0 : n / 2);
      box(c, ink, x - label.length * 4 - 3, y - 3, label.length * 8 + 6, 16);
      text(c, label, x, y, col, 2);
    }
    if (reduced) continue;
    if (type === "break" && n < 18) {
      for (let j = 0; j < 7; j++)
        box(
          c,
          j % 2 ? aqua : light,
          x + (j - 3) * n * 0.7,
          188 + (n * n) / 7 - n * (j % 3),
          3,
          5,
        );
    }
    if (type === "throw" && n < 9) {
      for (let j = 0; j < 3; j++)
        box(c, gold, x - 15 - n, 182 + j * 7, 30 + 2 * n, 1);
    }
    if (n > 11) continue;
    for (let k = 0; k < 11; k++) {
      const angle = k * 2.39,
        R = n * 2 + 4 + (k % 4);
      const X = x + cos(angle) * R,
        Y = 191 + sin(angle) * R;
      if (type === "dash") {
        box(c, "#ffdea688", X, 205 - n, 5, 3);
      } else
        line(
          c,
          k % 2 ? col : light,
          X,
          Y,
          X + cos(angle) * (12 - n),
          Y + sin(angle) * (12 - n),
          2,
        );
    }
  }
  c.restore();
  if (!preview) hud(c, g, names);
}
