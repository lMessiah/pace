import { chromium } from "playwright";
import { build } from "esbuild";
import { writeFileSync, mkdirSync } from "node:fs";
import { roster, moves } from "../shared/sim";
import { stages } from "../shared/stage";
const bundle = await build({
  stdin: {
    contents: `import {drawFighter,scene,portrait} from './client/art'; import {text} from './client/pixel'; import {create,pose,moves} from './shared/sim';Object.assign(window,{drawFighter,scene,create,pose,moves,portrait,text})`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
});
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  args: ["--disable-gpu"],
});
const states = [
  "idle",
  "walk",
  "run",
  "dash",
  "squat",
  "rise",
  "double",
  "fall",
  "fast",
  "land",
  "drop",
  "crouch",
  "shield",
  "release",
  "tech",
  "hit",
  "tumble",
  "escape",
  "freefall",
  "ko",
  "victory",
  ...Object.keys(moves),
];
const save = (name: string, data: string) =>
  writeFileSync(
    "assets/" + name + ".png",
    Buffer.from(data.split(",")[1], "base64"),
  );
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  mkdirSync("assets", { recursive: true });
  for (let i = 0; i < roster.length; i++) {
    const png = await page.evaluate(
      ({ states, i }) => {
        const w = window as any,
          canvas = document.createElement("canvas");
        canvas.width = 8 * 96;
        canvas.height = states.length * 96;
        const c = canvas.getContext("2d")!;
        states.forEach((key, row) => {
          for (let j = 0; j < 8; j++) {
            const m = w.moves[key],
              f = w.create(i, 0).p[0];
            f.x = f.y = 0;
            f.face = 1;
            f.state = m
              ? "attack"
              : key === "tumble"
                ? "hit"
                : key === "double"
                  ? "rise"
                  : key === "fast"
                    ? "fall"
                    : key;
            f.move = m ? key : "";
            f.vx = f.state === "hit" ? -4 : 4;
            f.platform =
              m?.lag ||
              [
                "rise",
                "double",
                "fall",
                "fast",
                "drop",
                "tumble",
                "escape",
                "freefall",
              ].includes(key)
                ? -1
                : 0;
            f.power = key === "tumble" ? 5 : 1;
            f.fast = key === "fast";
            f.duck = ["squat", "low", "crouch"].includes(key);
            f.jumps = key === "double" ? 0 : 1;
            f.left = 8 - j;
            f.t = m
              ? [
                  1,
                  m.startup,
                  m.startup + 1,
                  m.startup + Math.ceil(m.active / 2),
                  m.startup + m.active - 1,
                  m.startup + m.active,
                  m.startup + m.active + 3,
                  m.startup + m.active + m.recovery,
                ][j]
              : j * 2 + 1;
            f.previous = w.pose({ ...f, t: f.t - 1 });
            f.blade = w.pose(f);
            c.save();
            c.translate(j * 96 + 48, row * 96 + 64);
            w.drawFighter(c, f, j * 100, false);
            c.restore();
          }
        });
        return canvas.toDataURL();
      },
      { states, i },
    );
    save("fighter-" + i, png);
  }
  const png = await page.evaluate(({ count, names }) => {
    const w = window as any,
      canvas = document.createElement("canvas"),
      out = document.createElement("canvas");
    canvas.width = 480;
    canvas.height = 270;
    out.width = 960;
    out.height = Math.ceil(count / 2) * 270;
    for (let i = 0; i < count; i++) {
      const g = w.create(i % names.length, (i + 2) % names.length, true, i);
      w.scene(canvas.getContext("2d"), g, 1000, [], false, false, true);
      out
        .getContext("2d")!
        .drawImage(canvas, (i % 2) * 480, Math.floor(i / 2) * 270);
    }
    if (count % 2) {
      const c = out.getContext("2d")!;
      c.translate(480, Math.floor(count / 2) * 270);
      c.fillStyle = "#191626";
      c.fillRect(0, 0, 480, 270);
      w.text(c, "PACE", 240, 28, "#ffb257", 5);
      names.forEach((name, index) => {
        const x = 32 + index * 60;
        c.save();
        c.translate(x - 24, 95);
        c.scale(1.5, 1.5);
        w.portrait(c, index, 0);
        c.restore();
        w.text(c, name, x, 155, "#ffefd0", 2);
      });
    }
    return out.toDataURL();
  }, { count: stages.length, names: roster.map((f) => f.name) });
  save("stage-preview", png);
} finally {
  await browser.close();
}
