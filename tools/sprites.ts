import { chromium } from "playwright";
import { build } from "esbuild";
import { writeFileSync, mkdirSync } from "node:fs";
const bundle = await build({
  stdin: {
    contents: `import {drawFighter} from './client/art';import {create} from './shared/sim';Object.assign(window,{drawFighter,create})`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
});
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  args: ["--disable-gpu"],
});
try {
  const p = await browser.newPage();
  await p.addScriptTag({ content: bundle.outputFiles[0].text });
  const states = [
    "idle",
    "walk",
    "sprint",
    "dash",
    "sword",
    "sword",
    "sword",
    "spear",
    "raise",
    "shield",
    "hook",
    "catch",
    "bow",
    "fire",
    "hit",
    "tech",
    "clank",
    "finish",
    "ko",
    "victory",
  ];
  mkdirSync("assets", { recursive: true });
  for (let i = 0; i < 6; i++) {
    const png = await p.evaluate(
      ({ states, i }) => {
        const w = window as any;
        const atlas = document.createElement("canvas");
        atlas.width = 8 * 128;
        atlas.height = states.length * 64;
        const c = atlas.getContext("2d")!;
        states.forEach((state, row) => {
          for (let j = 0; j < 8; j++) {
            const f = w.create(i, 0).p[0];
            f.x = 0;
            f.face = 1;
            f.state = state;
            f.combo = row >= 4 && row <= 6 ? row - 3 : 0;
            f.t = [1, 4, 6, 9, 10, 12, 16, 21][j];
            f.charge = j * 8 + 4;
            f.weapon = "sword";
            c.save();
            c.translate(j * 128 + 60, row * 64 + 48 - 208);
            w.drawFighter(c, f, j * 100, false, false);
            c.restore();
          }
        });
        return atlas.toDataURL().split(",")[1];
      },
      { states, i },
    );
    writeFileSync("assets/fighter-" + i + ".png", Buffer.from(png, "base64"));
  }
} finally {
  await browser.close();
}
