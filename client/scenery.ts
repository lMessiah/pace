import { isKarasu } from "../shared/sim";
import { box, line, disc, ink, gold, light, type C } from "./pixel";
import { platforms } from "../shared/stage";
import { fairyStage, clockStage, boatStage, stageWidth, zenCourtyardStage, zenGardenStage } from "../shared/stage";
import type { Game } from "../shared/api";
const { floor, round: r, min, max, cos, sin, abs } = Math;
function seed(value: number) {
  return (n: number) =>
    floor(
      ((value = (Math.imul(value, 1664525) + 1013904223) >>> 0) / 4294967296) *
        n,
    );
}
function canvas(width = 480) {
  const layer = document.createElement("canvas");
  layer.width = width;
  layer.height = 270;
  return layer.getContext("2d")!;
}
type Rand = (n: number) => number;
type StageArt = { sky: C; view: C; branches: C; ground: C };
const cache: StageArt[] = [];
const roofs = [
  ["#29263c", "#3e4253", "#69747b", "#fff2cb", "#b6b7b2", "#956450"],
  ["#412234", "#613344", "#803c4a", "#fff0bb", "#c67053", "#743539"],
  ["#151636", "#262145", "#483c71", "#b7878c", "#674074", "#58314d"],
  ["#34273f", "#52404d", "#802a40", "#f8b091", "#c7444a", "#781e31"],
  ["#20162e", "#36243c", "#593142", "#eda861", "#9e4b42", "#552137"],
  ["#29344a", "#4d6176", "#90a4ae", "#f1dfb8", "#b3b0a1", "#735a4e"],
  ["#252632", "#49434d", "#897d78", "#dc9873", "#706b70", "#4c443f"],
  ["#12323d", "#21606b", "#57a3a0", "#c5d9bb", "#547c7c", "#34545b"],
  ["#392638", "#693a4a", "#ad5962", "#f1c394", "#af7c69", "#683b48"],
  ["#253044", "#3e5368", "#8296a0", "#f4dda9", "#8e9b91", "#535968"],
  ["#2e2440", "#514465", "#866f87", "#f3d9b8", "#876d83", "#544458"],
  ["#26334a", "#455a70", "#8293a1", "#ffd7a1", "#778c97", "#465563"],
  ["#243343", "#3b5f69", "#83a3a0", "#f8d49b", "#688b85", "#3b5960"],
  ["#243529", "#3c5940", "#78906c", "#e9dfad", "#718666", "#435942"],
  ["#26364b", "#4a6070", "#8ba4a6", "#d8bf9c", "#668083", "#394e5d"],
  ["#262940", "#454c68", "#7b8490", "#e5d0aa", "#887c79", "#4b5364"],
];
const platformsColor = [
  ["#fff2bf", "#c2b299", "#625561", "#3a394b"],
  ["#ffd079", "#c16d41", "#723844", "#3a1c30"],
  ["#c2ffed", "#639fab", "#454478", "#272347"],
  ["#ffdeb4", "#dc755a", "#902c49", "#552340"],
  ["#ffcc7b", "#c05b39", "#863444", "#391e32"],
  ["#eee2c2", "#aaa994", "#5c5961", "#343344"],
  ["#d7a07a", "#776a65", "#47464b", "#292b35"],
  ["#a7ded2", "#438d8a", "#345963", "#202f40"],
  ["#ffd8b0", "#c86c62", "#754454", "#3b2b45"],
  ["#f0dfb8", "#a99a7c", "#635e5b", "#373744"],
  ["#e7d4be", "#a9869b", "#66546d", "#383449"],
  ["#f3dbb1", "#a78768", "#5c5962", "#353744"],
  ["#ffe1a0", "#ba7657", "#714452", "#392d47"],
  ["#d9dda7", "#77926f", "#4d6651", "#2c3c39"],
  ["#f0d7a1", "#b67a5f", "#744c4b", "#3a3542"],
  ["#f2dfb6", "#a88770", "#665766", "#343447"],
];
// Broken blocks of sky, faceted mountain ranges and feathered mist
const skies = [
  ["#4674a2", "#84bad2", "#ffe2af", "#91aeb8", "#728696", "#405776"],
  ["#522f62", "#df6271", "#ffdb76", "#f69670", "#c6696d", "#924868"],
  ["#131432", "#393377", "#c980ae", "#5b4587", "#382962", "#212047"],
  ["#9995be", "#efc1c6", "#fff1d2", "#cd9caa", "#a086a3", "#776080"],
  ["#171734", "#29275d", "#b55568", "#653959", "#4f3154", "#291e40"],
  ["#536b82", "#b9bdba", "#ffddb1", "#abb8bd", "#737f88", "#384956"],
  ["#393b4b", "#918279", "#d29a6e", "#79716d", "#504c50", "#30353f"],
  ["#193448", "#427983", "#a4d6c6", "#416b78", "#2b5265", "#1c344b"],
  ["#624158", "#c77d83", "#ffe1b3", "#ae6977", "#744c67", "#433651"],
  ["#516c85", "#a9c2ca", "#f8d9a8", "#8098a5", "#596d7b", "#364859"],
  ["#55476c", "#bb789c", "#ffe0cf", "#9d729b", "#66517f", "#3b345c"],
  ["#3e5b78", "#99b6c4", "#ffe5b6", "#759aaa", "#4e7187", "#31465e"],
  ["#35465b", "#d88773", "#ffd88f", "#bd6f69", "#68536b", "#3a3b54"],
  ["#385344", "#77996d", "#e6e5ad", "#6e9472", "#486953", "#30483d"],
  ["#244253", "#52818c", "#b5d8ce", "#799ca2", "#426476", "#2b4257"],
  ["#353b59", "#69708a", "#c2af9c", "#9b93a4", "#655c75", "#39354d"],
];
function mix(a: string, b: string, f: number) {
  return (
    "#" +
    [1, 3, 5]
      .map((i) =>
        r(
          parseInt(a.slice(i, i + 2), 16) * (1 - f) +
            parseInt(b.slice(i, i + 2), 16) * f,
        )
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
function sky(c: C, id: number, rand: Rand) {
  const width = c.canvas.width, center = width / 2, scale = width / 480;
  const [top, haze, low, ...peaks] = skies[id];
  for (let j = 0; j <= 24; j++) {
    const u = j / 12,
      tint = u < 1 ? mix(top, haze, u) : mix(haze, low, u - 1);
    box(c, tint, 0, j * 7, width, 140);
    for (let k = 0; k < 34; k++)
      box(c, tint, rand(width), j * 7 - rand(3), rand(17));
  }
  if ([2, 4, 5, 6, 7, 8].includes(id)) {
    for (let i = 0; i < 130; i++)
      box(c, i % 5 ? "#cebbde66" : "#fffccb", rand(width), rand(120));
  }
  if (id !== 0) {
    const x = [0, 240, 240, 291, 174, 315, 124, 350, 124, 274, 104, 351, 210, 242, 240, 240][id] * scale,
      y = [0, 150, 73, 102, 60, 69, 92, 72, 81, 64, 86, 78, 70, 91, 61, 58][id],
      size = [0, 38, 24, 16, 12, 24, 14, 11, 20, 17, 15, 29, 20, 12, 32, 22][id];
    const color = [2, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15].includes(id) ? "#faf8f8" : "#fffbcb";
    for (let i = 4; i > 0; i--) disc(c, color + "15", x, y, size + i * 6);
    disc(c, color, x, y, size + 1);
    disc(c, id === 1 ? "#fff5b4" : color, x, y, size - 2);
    if ([4, 5, 6, 7, 9, 10, 11, 12, 13].includes(id)) disc(c, "#373064", x - 4, y - 4, size - 2);
  }
  for (let i = 0; i < 33; i++) {
    const x = rand(width + 20) - 45,
      y = 33 + rand(105);
    if (id === 1 && abs(x - 211) < 50 && y > 95) continue;
    for (let k = 0; k < 7; k++) {
      const w = 12 + rand(47),
        x1 = x + rand(42),
        h = 1 + rand(6);
      box(c, id === 0 ? "#ffffe36d" : haze + "5a", x1, y - h, w, h);
      box(c, id === 0 ? "#ffffff68" : low + "68", x1 - 4, y, w + 4);
    }
  }
  peaks.forEach((v, j) => {
    let d = 0,
      last = 0;
    const tint = mix(v, low, 0.27);
    for (let x = 0; x < width; x++) {
      d = d * 0.92 + rand(3) - 1;
      const y = r(
        (id === 1 ? 189 : id === 4 ? 164 : 150) +
          j * 19 -
          abs(x - center) * 0.21 +
          d +
          14 * sin(x * 0.034 + id * 3 + j * 5) +
          6 * sin(x * 0.071 - j) +
          2 * sin(x * 0.21 + j),
      );
      box(c, v, x, y, 1, 234 - y);
      if ((last - y) * (x - center) > 0)
        for (let k = 0; k < rand(23); k++)
          box(c, tint, x + Math.sign(center - x) * k, y + k, 1, rand(5));
      if (id === 4 && j !== 0 && rand(6) === 0)
        box(c, "#ffa653", x, y + rand(34), 2);
      if (id === 3 && j === 0 && abs(x - 134) < 49) {
        const h = abs(x - 134) * 1.13;
        box(c, v, x, 77 + h, 1, 70);
        if (h < 32) box(c, "#fff2e3", x, 77 + h, 1, (32 - h) * 0.51 + rand(5));
      }
      last = y;
    }
    if (id === 3)
      for (let i = 0; i < 110; i++)
        box(
          c,
          "#ffe9d53b",
          rand(520) - 40,
          129 + j * 29 + rand(39),
          12 + rand(79),
          rand(9),
        );
  });
  if (id === 1) {
    for (let j = 0; j < 4; j++) {
      const t = ["#ffdc88", "#faac6e", "#ca6168", "#8e4563"][j];
      for (let x = -20; x < 502; x += 3 + rand(16)) {
        const y =
          188 +
          j * 15 -
          sin(x * 0.055 + j) * 6 -
          rand(5) -
          abs(x - 240) * 0.095;
        const radius = 6 + rand(15);
        disc(
          c,
          j === 0 ? "#ffe899" : "#ffb075",
          x,
          r(y) - 1,
          radius + 4,
          radius,
        );
        disc(c, t, x, r(y), radius + 4, radius);
        box(c, t, x - radius - 4, y, 2 * radius + 8, 55);
      }
      for (let k = 0; k < 62; k++)
        box(
          c,
          ["#fff0ae", "#ffcf7e", "#fa9369", "#a75166"][j],
          rand(480),
          181 + j * 14 + rand(10),
          rand(25),
          1 + rand(2),
        );
    }
  }
}
function roof(c: C, id: number, x: number, y: number, w: number) {
  const [dark, tile, shine] = roofs[id];
  box(c, dark, x - w, y, w * 2, 4);
  for (let k = -w; k <= w; k++) {
    const h = r(2 + min(w * 0.22, 10) * (1 - (k / w) ** 2)),
      z = r(3 * (abs(k) / w) ** 8);
    const tint = k % 4 === 0 ? shine : tile;
    box(c, dark, x + k, y - h - z, 1, h + 3);
    box(c, tint, x + k, y - h - z, 1, h);
    box(c, shine, x + k, y - h - z, 1);
    if (k % 3 === 0) box(c, shine, x + k, y - z, 1, 2);
  }
  for (const d of [-1, 1])
    line(c, dark, x + d * (w - 5), y - 4, x + d * w, y - 8, 2);
}
function cave(c: C, x: number, y: number, width: number, height: number, rock: string, shadow: string) {
  // Rounded cave mouths read as carved openings instead of pasted dark boxes.
  disc(c, rock, x + width / 2, y + height * 0.43, width / 2, height * 0.43);
  box(c, rock, x, y + height * 0.42, width, height * 0.58);
  disc(c, shadow, x + width / 2, y + height * 0.48, width * 0.38, height * 0.34);
  box(c, shadow, x + width * 0.12, y + height * 0.46, width * 0.76, height * 0.54);
  box(c, "#71818a", x + width * 0.08, y + height * 0.42, width * 0.84, 2);
  for (const side of [0.13, 0.78])
    box(c, "#c3ae8a", x + width * side, y + height * 0.48, width * 0.08, 3);
}
function house(
  c: C,
  id: number,
  x: number,
  y: number,
  w: number,
  h: number,
  n: number,
) {
  const [dark, tile, , lit, wall, post] = roofs[id];
  for (let i = 0; i < n; i++) {
    const z = y - h * i,
      b = w - i * 4;
    box(c, dark, x - b, z - h, 2 * b, h);
    box(c, wall, x - b + 2, z - h + 4, b * 2 - 4, h - 6);
    for (let a = -b + 3; a < b - 3; a += 8) {
      box(c, id === 0 ? lit : tile, x + a, z - h + 5, 7, h - 8);
      if (id === 0) {
        box(c, dark, x + a + 2, z - h + 6, 3, h / 3);
        box(c, tile, x + a + 3, z - h + 6, 1, h / 3);
      } else {
        box(c, a % 3 === 0 ? lit : wall, x + a, z - h + 7, 6, h - 12);
        box(c, post, x + a + 2, z - h + 7, 1, h - 12);
        box(c, post, x + a, z - h * 0.5, 6);
      }
      box(c, post, x + a - 2, z - h, 2, h);
    }
    if (id !== 0) {
      box(c, post, x - b - 4, z - 6, 2 * b + 8, 2);
      for (let a = -b - 3; a < b + 4; a += 4) box(c, dark, x + a, z - 5, 1, 6);
      box(c, dark, x - b - 4, z, 2 * b + 8, 2);
    }
    roof(c, id, x, z - h, b + 8);
  }
}
function lamp(c: C, x: number, y: number) {
  for (let i = 1; i < 4; i++) disc(c, "#ff994a18", x, y, 4 + i * 4);
  box(c, ink, x - 2, y - 9, 5, 17);
  disc(c, "#e34939", x, y, 5, 7);
  disc(c, "#ffa447", x, y, 4, 6);
  disc(c, "#fff8b6", x, y, 2, 5);
  for (let a = -4; a <= 4; a += 4) box(c, "#ff722f9f", x - 4, y + a, 9);
}
function gate(c: C, x: number, y: number, b: number, h: number) {
  for (const d of [-1, 1]) {
    const X = x + d * b;
    line(c, "#672038", X - 5, y - h, X - 5 + 4 * d, y, 10);
    line(c, "#bb4146", X - 4, y - h, X - 4 + 4 * d, y, 6);
    box(c, "#48273e", X - 6 + 4 * d, y - 18, 12, 19);
    box(c, "#e59768", X - 6 + 4 * d, y - 18, 12, 2);
  }
  box(c, "#782643", x - b - 19, y - h + 16, b * 2 + 38, 6);
  box(c, "#d1544e", x - b - 19, y - h + 16, b * 2 + 38, 3);
  box(c, "#a32a41", x - 4, y - h, 8, 18);
  box(c, "#ffcb83", x - 2, y - h + 3, 4, 10);
  for (let i = -b - 28; i <= b + 28; i++) {
    const q = r(7 * (i / (b + 28)) ** 6);
    box(c, "#3f2a40", x + i, y - h - 10 - q, 1, 8);
    box(c, "#e45e53", x + i, y - h - 3 - q, 1, 5);
    if (i % 8 === 0)
      box(c, "#ffedab", x + i, y - h + 27 + r(9 * cos(i * 0.026)), 2, 5);
    box(c, "#a2684e", x + i, y - h + 26 + r(9 * cos(i * 0.026)));
  }
}
function foliage(
  c: C,
  x: number,
  y: number,
  len: number,
  angle: number,
  n: number,
  p: string[],
  rand: Rand,
) {
  const X = r(x + len * cos(angle)),
    Y = r(y + len * sin(angle));
  line(c, p[0], x, y, X, Y, 1 + n * n * 0.7);
  line(c, p[1], x, y, X, Y, n);
  if (n > 1) {
    foliage(c, X, Y, len * 0.75, angle + 0.51, n - 1, p, rand);
    foliage(c, X, Y, len * 0.8, angle - 0.48, n - 1, p, rand);
    foliage(c, X, Y, len * 0.66, angle + 0.12, n - 1, p, rand);
  } else {
    for (let k = 0; k < 16; k++) {
      const u = X + rand(38) - 19,
        v = Y + rand(24) - 14,
        w = 2 + rand(12);
      box(c, p[1], u, v, w, 6);
      box(c, p[2], u - 1, v - 1, w, 3);
      box(c, p[3], u + 1, v - 3, w, 2);
      box(c, p[4], u + rand(w), v - 4, rand(4), 2);
    }
  }
}
function build(id: number) {
  if (id === zenGardenStage || id === fairyStage || id === zenCourtyardStage || id === clockStage) return buildZenGarden();
  const world = stageWidth(id), rand = seed(7264 + id * 8),
    art = {
      sky: canvas(world),
      view: canvas(world),
      branches: canvas(world),
      ground: canvas(world),
    };
  sky(art.sky, id, rand);
  const c = art.view;
  if (id === 0) {
    house(c, 0, 231, 173, 47, 19, 4);
    house(c, 0, 157, 167, 29, 18, 2);
    house(c, 0, 307, 154, 22, 17, 3);
    box(c, "#d9d4c6", 0, 160, 480, 75);
    box(c, "#eee4c9", 0, 167, 480, 16);
    box(c, "#696074", 0, 184, 480, 47);
    for (let z = 189; z < 231; z += 9) {
      for (let x = -rand(14); x < 480; x += 17)
        box(c, ["#746b78", "#756f79", "#817883"][rand(3)], x, z, 16, 8);
    }
    for (let x = 0; x < 480; x += 7) box(c, ink, x, 155, 6, 6);
    for (let x = 0; x < 480; x += 40) box(c, "#575366", x, 167, 4, 13);
    roof(c, 0, 240, 158, 253);
    for (const x of [25, 455]) house(c, 0, x, 232, 44, 33, 3);
  } else if (id === 1) {
    for (const d of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const x = 240 + d * (147 + j * 29);
        box(c, "#562338", x, 191, 8, 43);
        box(c, "#9b4140", x + 2, 191, 2, 41);
        box(c, "#35192e", x - 2, 190, 12, 4);
        box(c, "#ffb25d", x - 2, 190, 12);
        if (j > 0)
          for (let i = 0; i < 29; i++)
            box(c, "#66263c", x - d * i, 196 + 5 * sin(i / 9), 1, 2);
      }
    }
  } else if (id === 2) {
    house(c, id, 93, 177, 49, 21, 3);
    house(c, id, 404, 166, 43, 20, 2);
    box(c, "#211d49", 0, 161, 480, 72);
    for (let x = 0; x < world; x++) {
      const d = abs(x - world / 2);
      box(
        c,
        d < 24 ? "#c6afef" : d < 60 ? "#7256bb" : "#413876",
        x,
        163,
        1,
        69,
      );
    }
    for (let j = 0; j < 660; j++) {
      const x = rand(world);
      box(
        c,
        abs(x - world / 2) < 20 && j % 3 === 0
          ? "#e4f2ff"
          : ["#282555", "#353069", "#61418e"][rand(3)],
        x,
        163 + rand(68),
        rand(24),
        1 + rand(2),
      );
    }
  } else if (id === 3) {
    house(c, id, 225, 230, 62, 27, 2);
    gate(c, 240, 228, 70, 111);
    for (let j = 0; j < 5; j++)
      box(c, "#b49594", 156 - j * 10, 206 + j * 5, 168 + 20 * j, 4);
    for (const x of [61, 419]) gate(c, x, 231, 35, 79);
  } else if (id === 5) {
    house(c, id, 240, 218, 91, 28, 4);
    house(c, id, 240, 144, 58, 24, 2);
    for (let x = 0; x < 480; x += 22) {
      box(c, "#c2bdad", x, 219 + rand(6), 20, 13);
      box(c, "#e1d3b1", x + 2, 220 + rand(3), 15, 2);
      if (x % 3 === 0) box(c, "#706e6c", x + 8, 226, 4, 4);
    }
    gate(c, 91, 222, 29, 68);
    for (const x of [49, 428]) lamp(c, x, 193);
  } else if (id === 6) {
    // An abandoned crossing: broken shrine beams, ash, and distant fractured towers.
    for (let k = 0; k < 8; k++) {
      const x = 28 + k * 61, h = 35 + rand(65);
      box(c, "#33333e", x, 226 - h, 27, h);
      for (let j = 0; j < h; j += 12) box(c, "#74655d", x + 4 + rand(17), 230 - h + j, 4, 3);
    }
    gate(c, 240, 224, 51, 100);
    box(c, "#4e4b50", 189, 128, 99, 5);
    box(c, "#a1755e", 194, 131, 3, 35);
    box(c, "#a1755e", 280, 131, 3, 35);
    for (let j = 0; j < 95; j++) box(c, j % 4 ? "#b59a86" : "#e3b18a", rand(480), 163 + rand(65), 1 + rand(2), 1 + rand(3));
  } else if (id === 7) {
    // Flooded old shopping lane with reflected lanterns and a roofline above water.
    for (let x = 0; x < 480; x += 48) {
      house(c, id, x + 24, 188, 31, 24, 2);
      for (let y = 206; y < 230; y += 6) box(c, y % 2 ? "#387c83" : "#4b9693", x, y, 46, 2);
      lamp(c, x + 24, 183);
    }
    box(c, "#24576a", 0, 211, 480, 20);
    for (let x = 0; x < 480; x += 7) box(c, x % 4 ? "#80c5b4" : "#e3d59b", x, 215 + 4 * sin(x * 0.04), 4, 1);
  } else if (id === 8) {
    house(c, id, 240, 213, 76, 26, 3);
    gate(c, 240, 225, 58, 91);
    for (let j = 0; j < 8; j++) box(c, j % 2 ? "#c6636c" : "#ed9a88", 45 + rand(390), 95 + rand(107), 3 + rand(8), 3 + rand(5));
    for (const x of [73, 407]) {
      box(c, "#423747", x, 158, 7, 72);
      for (let j = 0; j < 5; j++) disc(c, "#cb6179", x + (j % 2) * 23 - 9, 139 + j * 8, 15, 9);
    }
  } else if (id === 9) {
    // Bell Tower: the high roof perch overlooks two compact side landings.
    box(c,"#46566a",0,151,480,80);
    for(let x=0;x<480;x+=26){box(c,x%3?"#596778":"#687785",x,153+8*sin(x*.02),24,79);box(c,"#7c8790",x,153+8*sin(x*.02),24,2);}
    house(c,id,240,150,82,24,3);
    gate(c,240,227,92,91);
    for(const x of [60,420]){box(c,"#443849",x-6,104,12,126);box(c,"#9b785c",x-2,105,4,125);roof(c,id,x,105,24);}
    lamp(c,240,91);
    box(c,"#68503f",186,43,108,5);box(c,"#d2ad75",190,45,100,2);
  } else if (id === 10) {
    // Wisteria Pavilion: a flowering canopy and quiet moving central balcony.
    for(const x of [42,438]){box(c,"#352f39",x-17,44,34,187);box(c,"#71505e",x-7,44,14,187);}
    for(let x=0;x<480;x+=36){const y=40+7*sin(x*.018);line(c,"#76556d",x,y,x+30,y+3,3);for(let j=0;j<3;j++)disc(c,j%2?"#b56eaa":"#e4a6cd",x+12+j*5,y+5,4,5);}
    foliage(c,36,67,86,-.18,3,["#47354b","#79516f","#a96991","#cf8eaa","#f0c4d5"],rand);
    foliage(c,444,67,86,Math.PI+.18,3,["#47354b","#79516f","#a96991","#cf8eaa","#f0c4d5"],rand);
    for(const x of [90,390]){house(c,id,x,165,52,21,2);lamp(c,x,143);}
    box(c,"#594455",153,104,174,7);box(c,"#bf83a3",158,106,164,2);
    for(const x of [175,240,305]){line(c,"#4d3a50",x,108,x,175,3);disc(c,"#d58bb1",x,116,8,11);}
    roof(c,id,240,48,90);
  } else if (id === 11) {
    // Mosslight Grotto: twin cave shelves beneath a luminous mineral arch.
    box(c,"#202936",0,102,480,129);
    cave(c,13,71,146,117,"#53616a","#151b27");
    cave(c,321,71,146,117,"#53616a","#151b27");
    for(const x of [48,432]){box(c,"#68757a",x-8,177,16,54);box(c,"#303b47",x-3,183,6,47);}
    for(let x=0;x<480;x+=24){const y=114+12*sin(x*.026);box(c,"#758782",x,y,24,3);box(c,"#3f5055",x+5,y+5,16,36);}
    for(const x of [108,372]){box(c,"#44505a",x-7,35,14,135);box(c,"#8a9490",x-2,38,4,130);lamp(c,x,53);}
    box(c,"#46534c",155,58,170,7);box(c,"#a6b887",160,60,160,2);
    for(let x=169;x<319;x+=13){box(c,"#b4c58a",x,62,3,7);}
  } else if (id === 15) {
    // Stillwater Eyrie: an old hilltop fortress with isolated high roosts.
    box(c, "#34364c", 0, 156, 480, 75);
    for (let x = 0; x < 480; x += 32) {
      box(c, "#4d5061", x, 159 + 3 * sin(x * 0.04), 29, 70);
      box(c, "#85808a", x + 3, 160 + 3 * sin(x * 0.04), 23, 2);
    }
    house(c, id, 240, 219, 118, 29, 4);
    gate(c, 240, 226, 64, 94);
    for (const x of [64, 416]) {
      box(c, "#4b4659", x - 9, 43, 18, 188);
      box(c, "#a99a88", x - 3, 46, 6, 185);
      roof(c, id, x, 92, 51);
      lamp(c, x, 115);
    }
    for (const x of [145, 335]) house(c, id, x, 183, 60, 21, 2);
    line(c, "#817c88", 150, 105, 182, 146, 3);
    line(c, "#817c88", 330, 105, 298, 146, 3);
    for (let i = 0; i < 13; i++) box(c, i % 2 ? "#d1b18f" : "#857b89", 23 + i * 36, 52 + (i % 3) * 8, 2, 2);
  } else if (id === boatStage) {
    // Tidebound Junk: curved, segmented deck above a dangerous open sea.
    box(c,"#173347",0,178,480,92);
    for(let y=183;y<270;y+=9) for(let x=-15;x<500;x+=31) box(c,(x+y)%3?"#5ba1a5":"#a0c9b8",x+9*sin(y*.04+x),y,18,1);
    for(const x of [25,455]) { box(c,"#27303b",x-5,75,10,115); box(c,"#937252",x-3,78,6,109); }
    for(let x=50;x<440;x+=38){const y=195+19*sin((x-34)*Math.PI/382);box(c,"#654447",x,y,31,9);box(c,"#bd8662",x,y,29,2);}
    for(const x of [96,384]) { line(c,"#533847",x,79,x,166,4); lamp(c,x,98); }
    box(c,"#4a3441",147,124,186,8); box(c,"#cd9866",154,126,171,3);
    for(let j=0;j<9;j++) line(c,"#9a775e",156+j*20,129,169+j*18,177,1);
    line(c,"#6a5360",145,121,337,121,2);
  } else if (id === 13) {
    // Bamboo Switchback: dense grove foliage kept behind clear fighting lanes.
    for(let side=0;side<2;side++){const base=side?260:14;for(let j=0;j<9;j++){const x=base+j*24+rand(12),h=79+rand(115);box(c,"#253b35",x,231-h,5,h);box(c,j%2?"#64845b":"#82a06c",x+1,231-h,2,h);for(let y=231-h+18;y<221;y+=27){box(c,"#c2d398",x-2,y,9,2);for(const d of [-1,1])line(c,"#617d5a",x+2,y,x+d*(16+rand(15)),y-9-rand(13),2);}}}
    for(let i=0;i<100;i++){const x=rand(480),y=70+rand(155);box(c,i%3?"#bfd18b":"#e0d7a2",x,y,1+rand(2),2);}
  } else {
    for (let j = 0; j < 2; j++) {
      for (let x = -11; x < 510;) {
        const y = 203 + j * 37 - abs(x - 240) * 0.31 + rand(21);
        house(c, id, x, y, 22, 17, 1 + rand(2));
        x += 39 + rand(9);
      }
      box(c, "#251a4460", 0, 32, 480, 199);
      for (let k = 0; k < 54; k++) {
        const x = rand(480),
          y = 183 - abs(x - 240) * 0.3 + rand(23);
        box(c, k % 3 ? "#df7a4d" : "#ffbf6a", x, y, 1 + rand(2), 2);
      }
    }
    for (const x of [28, 452]) {
      house(c, id, x, 235, 60, 37, 4);
      for (let i = 0; i < 3; i++)
        lamp(c, x + (x < 240 ? 1 : -1) * 56, 139 + i * 37);
    }
    for (let j = 0; j < 480; j++) {
      const y = 58 + 36 * sin((j * Math.PI) / 480);
      box(c, "#39203a", j, y, 1, 2);
      if (j % 40 === 0) lamp(c, j, y + 9);
    }
  }
  const leaves = [
    ["#282d42", "#24464d", "#356452", "#629655", "#bbcd6a"],
    [],
    ["#211333", "#3a194e", "#622770", "#943b90", "#d56aaf"],
    ["#49243d", "#a04065", "#d86586", "#fb9daa", "#ffe8d9"],
    ["#180f2c", "#352037", "#621835", "#af2e38", "#db5140"],
    ["#292d3a", "#596170", "#85847f", "#a49d88", "#ddd0ad"],
    ["#2e2e38", "#584d4d", "#81665a", "#aa785c", "#dd9b6b"],
    ["#18333c", "#27636a", "#43938d", "#77b6a4", "#b7d1aa"],
    ["#3b2b42", "#79404d", "#b65b68", "#db8490", "#f2c6ae"],
    ["#283d4d", "#53616a", "#897e73", "#b6a48a", "#e5d4ad"],
    ["#34314d", "#5d4260", "#92617e", "#bd83a0", "#ead1c1"],
    ["#344252", "#536779", "#728795", "#9dafac", "#d0d5c6"],
    ["#322d49", "#654257", "#a45965", "#d88475", "#ffd293"],
    ["#293c32", "#456346", "#668459", "#91a36c", "#c7ca8e"],
    ["#303c53", "#4e6576", "#8f9b9b", "#c7bca3", "#74898b"],
    ["#30423d", "#4f6951", "#7d9a69", "#b3c185", "#d2d3a2"],
    ["#2a2b3c", "#474a61", "#747287", "#aaa291", "#e0cba5"],
  ][id];
  for (const d of [1, -1]) {
    const branch = art.branches;
    branch.save();
    branch.translate(d === 1 ? 0 : world, 0);
    branch.scale(d, 1);
    if (id !== 1) {
      foliage(
        branch,
        -20,
        193,
        id === 4 ? 45 : 59,
        d === 1 ? -1.26 : -1.19,
        4,
        leaves,
        rand,
      );
      foliage(branch, -14, 172, 40, -0.85, 3, leaves, rand);
    }
    if (id === 2 || id === 3) {
      const x = 30;
      box(branch, "#291d42", x - 5, 192, 11, 45);
      box(branch, "#60517b", x + 1, 192, 4, 45);
      box(branch, "#211931", x - 11, 188, 23, 5);
      box(branch, "#211931", x - 8, 174, 17, 16);
      box(branch, "#ffb559", x - 5, 174, 11, 14);
      box(branch, light, x - 3, 175, 7, 12);
      box(branch, "#743346", x, 175, 1, 13);
      roof(branch, id, x, 173, 14);
      for (let i = 0; i < 4; i++) disc(branch, "#ffa34916", x, 182, 12 + i * 4);
    }
    branch.restore();
  }
  if (id === 1) {
    // Two tiny flocks over the cloud bank.
    for (const side of [-1, 1])
      for (let i = 0; i < 5; i++) {
        const x = 240 + side * (64 + 12 * i),
          y = 118 + rand(9) - 4 * i + (side > 0 ? 13 : 0);
        line(c, "#ac445c", x - 3, y - 2, x, y);
        line(c, "#ac445c", x, y, x + 3, y - 1);
      }
  }
  const g = art.ground;
  const [lit, top, face, dark] = platformsColor[id];
  if(id===boatStage) {
    box(g,"#163246",0,178,world,92);
    for(let y=184;y<270;y+=8) for(let x=0;x<world;x+=22) box(g,(x+y)%3?"#387c8a":"#6ba5a3",x+5*sin(x*.02+y),y,13,1);
  } else {
    box(g, ink, 0, 231, world, 39);
    for (let y = 231; y < 270; y += 11) {
      for (let x = -rand(34); x < world;) {
      const w = 27 + rand(25);
      box(g, y === 231 ? face : dark, x, y, w - 1, 10);
      if (y === 231) {
        box(g, top, x, y, w - 1, 4);
        box(g, lit, x, y, w, 2);
        box(g, dark, x, y + 7, w - 1, 2);
      }
      for (let i = 0; i < 7; i++)
        box(
          g,
          i % 2 ? "#190e262b" : "#ffc08318",
          x + rand(w - 6),
          y + rand(10),
          rand(7),
          2,
        );
      x += w;
      }
    }
  }
  return art;
}
function buildZenGarden(): StageArt {
  const art = { sky: canvas(), view: canvas(), branches: canvas(), ground: canvas() };
  const sky = art.sky, view = art.view, branches = art.branches, ground = art.ground;
  box(sky, "#8a9eaa", 0, 0, 480, 270);
  for (let y = 0; y < 150; y += 6) {
    const f = y / 150, col = mix("#74879b", "#e8c99a", f * .66);
    box(sky, col, 0, y, 480, 6);
  }
  disc(sky, "#fff0c8", 369, 64, 18);
  disc(sky, "#ffe6ad45", 369, 64, 27);
  for (let j = 0; j < 5; j++) {
    const col = ["#81919a", "#9ba6a2", "#b3b4a7"][j % 3];
    for (let x = 0; x < 480; x++) {
      const y = 158 + j * 13 - abs(x - 240) * (.11 + j * .008) + 5 * sin(x * .03 + j * 2.4);
      box(sky, col, x, y, 1, 84 - (y - 158));
    }
    box(sky, "#eee4c840", 0, 160 + j * 13, 480, 7);
  }
  // Distant meditation hall with a deliberately low roofline.
  box(view, "#6e5f55", 248, 112, 137, 83);
  box(view, "#c2aa86", 258, 119, 118, 72);
  box(view, "#594b48", 276, 133, 86, 59);
  box(view, "#332f35", 292, 145, 52, 47);
  for (const x of [269, 365]) { box(view, "#55464a", x, 114, 7, 78); box(view, "#b07758", x + 2, 118, 3, 73); }
  roof(view, 0, 316, 112, 91);
  box(view, "#9b795d", 260, 115, 113, 4);
  for (const x of [282, 352]) { box(view, "#563c3b", x, 149, 18, 30); box(view, "#e3b878", x + 3, 152, 12, 21); box(view, "#fff0c8", x + 6, 155, 6, 15); }
  // Pale raked gravel terraces and charcoal stone groupings.
  box(view, "#c8c0aa", 0, 174, 480, 57);
  for (let y = 179; y < 231; y += 7) {
    line(view, y % 2 ? "#e5ddc8" : "#b4ad9c", 0, y, 480, y, 1);
    for (let x = y % 2 ? 18 : 0; x < 480; x += 31) box(view, "#f0e8d2", x, y + 2, 13, 1);
  }
  for (const [x, y, rx, ry] of [[121, 186, 15, 7], [145, 184, 9, 6], [350, 190, 17, 8], [327, 187, 8, 6], [223, 208, 11, 6]] as const) {
    disc(view, "#59665b", x, y + 2, rx + 2, ry + 2); disc(view, "#39443f", x, y, rx, ry); disc(view, "#697466", x - 2, y - 2, rx * .6, ry * .5);
    for (let k = -2; k <= 2; k++) line(view, "#ddd4bd", x - rx - 8, y + k * 3, x - rx - 2, y + k * 2, 1);
  }
  // A small reflecting pond sits behind the foreground veranda.
  box(view, "#6e9995", 34, 196, 74, 30); box(view, "#a9c5b2", 40, 200, 61, 2);
  line(view, "#d8dcc2", 47, 207, 89, 207, 1); line(view, "#d8dcc2", 54, 216, 79, 216, 1);
  for (const x of [61, 426]) {
    box(view, "#4e4b46", x - 4, 179, 9, 52); box(view, "#967b5f", x - 2, 180, 5, 50);
    box(view, "#39383b", x - 12, 176, 25, 4); box(view, "#ad8b65", x - 9, 177, 19, 2);
    box(view, "#54483f", x - 3, 149, 7, 21); box(view, "#d8b27b", x - 5, 153, 11, 12); box(view, "#fff0bd", x - 2, 155, 5, 8);
  }
  // Bamboo and maple silhouettes remain behind the fighters.
  for (const side of [-1, 1]) {
    const start = side < 0 ? 13 : 440;
    for (let n = 0; n < 4; n++) {
      const x = start + n * (side < 0 ? 13 : -13), h = 88 + (n % 3) * 13;
      box(view, "#354b43", x, 231 - h, 5, h); box(view, "#82936d", x + 1, 231 - h, 2, h);
      for (let y = 231 - h + 18; y < 225; y += 25) box(view, "#b9c597", x - 2, y, 9, 2);
    }
  }
  // Low maple branches frame the composition without covering the arena.
  for (const side of [-1, 1]) {
    const x = side < 0 ? 32 : 448;
    line(branches, "#58454a", x, 25, x + side * 33, 97, 5);
    line(branches, "#71575a", x + side * 16, 50, x + side * 42, 42, 3);
    for (let n = 0; n < 10; n++) {
      const px = x + side * (14 + n * 4), py = 39 + (n % 5) * 10;
      disc(branches, ["#b86e65", "#d38a78", "#e1aa8d"][n % 3], px, py, 5, 4);
    }
  }
  // Broad low fighting veranda with cedar beams and discreet joinery.
  box(ground, "#312f34", 0, 231, 480, 39);
  box(ground, "#55413d", 0, 231, 480, 9);
  box(ground, "#ae8967", 0, 231, 480, 3);
  box(ground, "#806149", 0, 235, 480, 4);
  for (let x = 0; x < 480; x += 32) {
    line(ground, "#5c453d", x, 235, x + 5, 239, 1);
    box(ground, "#c29a72", x + 4, 232, 2, 1);
    box(ground, "#43363a", x, 246, 30, 2);
  }
  for (let y = 250; y < 270; y += 9) for (let x = 0; x < 480; x += 46) box(ground, y % 2 ? "#484044" : "#3e3940", x, y, 42, 6);
  return art;
}
export type Camera = { x: number; y: number; zoom: number };
export function terrain(c: C, id: number, v: Camera, t: number, night = false) {
  if (id === 12) id = 15; // Stillwater retains its original palette slot.
  if (id === zenGardenStage || id === fairyStage || id === zenCourtyardStage || id === clockStage) {
    const art = (cache[id] ??= build(id));
    box(c, "#8a9eaa", 0, 0, 480, 270);
    c.drawImage(art.sky.canvas, 0, 0); c.drawImage(art.view.canvas, 0, 0);
    c.drawImage(art.branches.canvas, 0, 0);
    if (night) {
      box(c, "#070d2180", 0, 0, 480, 231);
      disc(c, "#f2dfb6", 365, 49, 18);
      disc(c, "#c6c1bd", 358, 45, 17);
      for (const [x, y] of [[74, 176], [405, 177], [433, 211]] as const) {
        box(c, "#8e7950", x, y, 8, 24);
        box(c, "#e8c776", x + 2, y + 5, 4, 8);
        box(c, "#ffe9ae38", x - 5, y + 2, 18, 19);
      }
      box(c, "#efc67d13", 0, 198, 480, 33);
    } else {
      // Morning light shifts by a pixel; decorative and independent of sim ticks.
      box(c, "#fff0c80b", 0, 0, 480, 156 + r(sin(t * .00012)));
    }
    return;
  }
  const art = (cache[id] ??= build(id));
  const world = stageWidth(id);
  const width = 480 / v.zoom,
    height = 270 / v.zoom;
  // Wide-stage zoom exposes more vertical camera space than the authored
  // 270-unit scenery layer. Keep it filled with the stage's own sky color.
  box(c, skies[id][0], 0, 0, 480, 270);
  for (const [layer, z] of [
    [art.sky, 0.33],
    [art.view, 0.74],
    [art.branches, 0.91],
  ] as const) {
    const mx = (v.x + width / 2 - world / 2) * z,
      my = (v.y + height / 2 - 135) * z;
    const sway = layer === art.branches ? r(1.5 * sin(t * 0.001)) : 0;
    const w = world - (world - width) * z,
      h = 270 - (270 - height) * z;
    c.drawImage(
      layer.canvas,
      world / 2 + mx - w / 2,
      135 + my - h / 2,
      w,
      h,
      sway - (layer === art.branches ? 2 : 0),
      0,
      layer === art.branches ? 484 : 480,
      270,
    );
  }
}
export function surface(
  c: C,
  id: number,
  layout: Game["platforms"],
  time: number,
  night = false,
  fighters?: Game["p"],
) {
  if (id === 12) id = 15;
  const drawGalePlatforms = () => {
    for (const platform of layout) {
      if (platform.owner === undefined) continue;
      const { x, y, w } = platform;
      const black = fighters && isKarasu(fighters[platform.owner].id);
      box(c, black ? "#000000" : "#063d32", x - 2, y + 1, w + 4, 6);
      box(c, black ? "#101014" : "#096846", x - 1, y - 1, w + 2, 4);
      box(c, black ? "#24242a" : "#28bf78", x, y - 2, w, 2);
      box(c, black ? "#aaaab4" : "#a4ffd0", x + 3, y - 2, w - 6, 1);
      for (let k = 5; k < w - 3; k += 10) box(c, black ? "#33333c" : "#0b8d5b", x + k, y + 2, 3, 3);
    }
  };
  if (id === zenGardenStage || id === fairyStage || id === zenCourtyardStage || id === clockStage) {
    const art = (cache[id] ??= build(id));
    c.drawImage(art.ground.canvas, 0, 0);
    if (night) {
      box(c, "#0b102b70", 0, 0, 480, 270);
      box(c, "#e7c77b18", 0, 229, 480, 8);
    }
    for (let j = 0; j < 7; j++) {
      const x = (time * .006 + j * 73 + 32 * sin(time * .0008 + j)) % 480;
      const y = 142 + (j * 17 + r(time * .009)) % 81;
      box(c, j % 3 ? "#c56e62" : "#d8a277", x, y, 2 + j % 2, 1);
    }
    for (let j = 0; j < 3; j++) {
      const x = 47 + ((time * .025 + j * 29) % 42), y = 202 + j * 7;
      line(c, "#d5e0c4", x, y, x + 13, y, 1);
    }
    if (id === fairyStage || id === zenCourtyardStage || id === clockStage) {
      for (const platform of layout.slice(1).filter((p) => p.owner === undefined)) {
        const { x, y, w } = platform;
        box(c, "#28232b", x - 2, y + 1, w + 4, 7);
        box(c, "#4c3a3b", x, y + 1, w, 4);
        box(c, "#b28b68", x, y, w, 2);
        box(c, "#d7b889", x + 3, y, w - 6, 1);
        for (let k = 8; k < w - 3; k += 17) box(c, "#806047", x + k, y + 2, 1, 3);
      }
    }
    drawGalePlatforms();
    return;
  }
  const [lit, top, face, dark] = platformsColor[id];
  if (id === 2)
    for (let k = 0; k < 10; k++) {
      box(
        c,
        "#fff6ff94",
        224 + sin(k * 9 + time * 0.001) * 20,
        178 + k * 5,
        4 + 3 * sin(time * 0.003 + k),
      );
    }
  c.drawImage(cache[id].ground.canvas, 0, 0);
  if (id === 13) {
    for (const x of [78, 93, 220, 253, 381, 396]) {
      box(c, "#254439", x, 161, 7, 70);
      box(c, "#77994e", x + 1, 161, 4, 70);
      box(c, "#bcc974", x + 2, 161, 1, 70);
      for (let y = 169; y < 230; y += 18) box(c, "#adb762", x - 1, y, 9, 2);
      line(c, "#607740", x + 3, 188, x + (x < 240 ? 25 : -19), 162, 4);
    }
  }
  for (let i = id === boatStage ? 0 : 1; i < layout.length; i++) {
    const { x, y, w } = layout[i];
    if (id === 8 && layout[i].owner === undefined) {
      box(c, "#1c1223", x-2, y-2, w+4, 10);
      box(c, "#a12f31", x, y+2, w, 4);
      box(c, "#fff3ba", x, y, w, 2);
      for (const end of [x, x+w-6]) {
        box(c, "#ffb94b", end, y+2, 6, 5);
        box(c, "#fff3ba", end+2, y+7, 2, 3);
      }
      continue;
    }
    box(c, ink, x - 1, y, w + 2, 7);
    box(c, ink, x + 4, y + 6, w - 8, 3);
    box(c, face, x, y + 1, w, 5);
    box(c, top, x, y + 1, w, 2);
    box(c, lit, x, y, w, 1);
    for (let k = 4; k < w - 2; k += 8) box(c, dark, x + k, y + 3, 4, 3);
    for (const a of [x + 6, x + w - 9]) {
      box(c, ink, a - 3, y + 3, 8, 7);
      box(c, top, a - 2, y + 4, 6, 3);
      box(c, lit, a, y + 4, 2, 7);
      if (id === 2 && i > 1) box(c, lit, a - 1, y + 14 + sin(time * 0.004), 4);
    }
  }
  for (let j = 0; j < 20; j++) {
    const x = (time * 0.014 + j * 193 + sin(time * 0.001 + j) * 6) % stageWidth(id);
    const y = (time * 0.009 + j * 57) % 221;
    box(
      c,
      ["#ddf18f", "#ffe3b3", "#dda1ff", "#ffc1d3", "#ff9943", "#b7d5e0", "#ffad78", "#84d5cb", "#ffbd91", "#f2d4a0", "#d8a6da", "#b5dce9", "#ffc16e", "#b9d985", "#ffd087"][id],
      x,
      y,
      (j % 3) + 1,
      (j % 2) + 1,
    );
  }
  drawGalePlatforms();
}

export function thumbnail(c: C, stage: number) {
  c.save();
  c.imageSmoothingEnabled = false;
  c.scale(0.5, 0.5);
  terrain(c, stage, { x: 0, y: 0, zoom: 480 / stageWidth(stage) }, 0);
  surface(c, stage, platforms(stage, 0), 0);
  c.restore();
}
