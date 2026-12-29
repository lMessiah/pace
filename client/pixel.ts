export type C = CanvasRenderingContext2D;
export const ink = "#20182c",
  light = "#fff4cd",
  gold = "#ffd566",
  aqua = "#8eebef",
  red = "#ff7251";
const { abs, round: r, sin, cos, min, max, floor } = Math;
export function box(c: C, col: string, x: number, y: number, w = 1, h = 1) {
  c.fillStyle = col;
  c.fillRect(r(x), r(y), r(w), r(h));
}
export function line(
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
export function disc(
  c: C,
  col: string,
  x: number,
  y: number,
  R: number,
  h = R,
) {
  for (let j = -h; j <= h; j++) {
    const a = r(R * Math.sqrt(1 - (j / h) ** 2));
    box(c, col, x - a, y + j, 2 * a + 1);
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
export function text(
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
