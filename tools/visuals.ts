import { chromium } from "playwright";
import { build } from "esbuild";
import { writeFileSync, mkdirSync } from "node:fs";
import { stages } from "../shared/stage";
const bundle = await build({
  stdin: {
    contents: `import {drawFighter,geometry,portrait} from "./client/fighters";import {scene,captureEffects,resetEffects} from "./client/art";import {create,pose,moves,step,rules} from "./shared/sim";import {K} from "./shared/api";import {bot,grandmaster} from "./shared/cpu";Object.assign(window,{drawFighter,geometry,portrait,scene,captureEffects,resetEffects,create,pose,moves,step,rules,bot,grandmaster,K})`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  write: false,
});
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE,
  args: ["--disable-gpu", "--disable-dev-shm-usage"],
});
const dir = "docs/screens/";
mkdirSync(dir, { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await page.addInitScript("window.__name=x=>x");
  await page.evaluate("window.__name=x=>x");
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  const save = (name: string, data: string) =>
    writeFileSync(
      dir + name + ".png",
      Buffer.from(data.split(",")[1], "base64"),
    );
  for (const [id, name] of stages.entries())
    save(
      name,
      await page.evaluate((i) => {
        const w = window as any,
          c = document.createElement("canvas");
        c.width = 960;
        c.height = 540;
        const g = w.create(i % 7, (i + 2) % 7, false, i);
        g.phase = "fight";
        w.resetEffects();
        for (let n = 0; n < 28; n++) w.step(g, n < 8 ? 16 : 0, 0);
        w.scene(
          c.getContext("2d"),
          g,
          800,
          ["Left", "Right"],
          false,
          false,
          false,
        );
        return c.toDataURL();
      }, id),
    );
  const cameraFrames = await page.evaluate(() => {
    const w = window as any;
    const capture = (left: number, right: number, leftY = 231, rightY = 231, advance = true) => {
      const c = document.createElement("canvas");
      c.width = 960;
      c.height = 540;
      const g = w.create(0, 1, false, 9);
      g.phase = "fight";
      g.p[0].x = left;
      g.p[1].x = right;
      g.p.forEach((f: any, i: number) => {
        f.y = i ? rightY : leftY;
        f.platform = leftY === 231 && rightY === 231 ? 0 : -1;
        f.previous = f.blade = w.pose(f);
      });
      w.resetEffects();
      for (let frame = 0; frame < 60; frame++) {
        if (advance) w.step(g, 0, 0);
        w.scene(c.getContext("2d"), g, frame * 16.67, ["Left", "Right"], false, false, false);
      }
      return c.toDataURL();
    };
    return [capture(30, 450), capture(210, 270), capture(42, 438, 58, 228, false)];
  });
  save("camera-full-stage", cameraFrames[0]);
  save("camera-close-stage", cameraFrames[1]);
  save("camera-vertical-stage", cameraFrames[2]);
  save("gale-force", await page.evaluate(() => {
    const w = window as any, c = document.createElement("canvas");
    c.width = 960; c.height = 540;
    const g = w.create(7, 7, true, 1);
    g.phase = "fight"; g.costumes = [0, 1];
    g.p[0].x = 200; g.p[1].x = 224;
    g.p.forEach((f: any) => { f.y = 231; f.platform = 0; f.previous = f.blade = w.pose(f); });
    w.resetEffects();
    w.step(g, w.K.dash | w.K.shield, 0); w.captureEffects(g);
    for (let frame = 0; frame < 12 && !g.events.some((event: any) => event.i === 0 && event.type === "galeHit"); frame++) {
      w.step(g, 0, 0); w.captureEffects(g);
    }
    while (g.stop) { w.step(g, 0, 0); w.captureEffects(g); }
    for (let frame = 0; frame < 5; frame++) { w.step(g, 0, 0); w.captureEffects(g); }
    w.scene(c.getContext("2d"), g, g.tick * 16.67, ["Kaze", "Kaze"], false, false, false);
    return c.toDataURL();
  }));
  save("gale-plant", await page.evaluate(() => {
    const w = window as any, c = document.createElement("canvas");
    c.width = 960; c.height = 540;
    const g = w.create(7, 7, true, 1);
    g.phase = "fight"; g.costumes = [0, 1];
    g.p[0].x = 205; g.p[1].x = 242;
    g.p[0].y = g.p[1].y = 231;
    g.p[0].platform = g.p[1].platform = 0;
    g.p[0].state = "galePlant"; g.p[0].t = 7; g.p[0].left = w.rules.galeForce.plantLag - 7;
    g.p.forEach((f: any) => { f.previous = f.blade = w.pose(f); });
    w.resetEffects();
    w.scene(c.getContext("2d"), g, 920, ["Kaze", "Kaze"], false, false, false);
    return c.toDataURL();
  }));
  save("gale-platform-drop", await page.evaluate(() => {
    const w = window as any, c = document.createElement("canvas");
    c.width = 960; c.height = 540;
    const g = w.create(7, 0, true, 1);
    g.phase = "fight"; g.p[0].x = 205; g.p[1].x = 242;
    g.p.forEach((f: any, i: number) => {
      f.y = i ? 180 : 180; f.platform = -1; f.vy = 0;
      f.state = "fall"; f.previous = f.blade = w.pose(f);
    });
    w.resetEffects();
    w.step(g, w.K.dash | w.K.shield, 0); w.captureEffects(g);
    for (let frame = 0; frame < 20 && !g.p[0].galeHit; frame++) { w.step(g, 0, 0); w.captureEffects(g); }
    while (g.stop) { w.step(g, 0, 0); w.captureEffects(g); }
    for (let frame = 0; frame < 20 && g.p[0].state !== "galePlant"; frame++) { w.step(g, 0, 0); w.captureEffects(g); }
    w.step(g, w.K.down, 0); w.captureEffects(g);
    w.scene(c.getContext("2d"), g, g.tick * 16.67, ["Kaze", "Rei"], false, false, false);
    return c.toDataURL();
  }));
  save("karasu-portrait", await page.evaluate(() => {
    const w=window as any,c=document.createElement("canvas");c.width=320;c.height=320;
    w.portrait(c.getContext("2d"),9,0);return c.toDataURL();
  }));
  save("grandmaster-entrance", await page.evaluate(() => {
    const w=window as any,c=document.createElement("canvas");c.width=960;c.height=540;
    const g=w.create(0,9,false,17,3,[0,0]);g.zenNight=true;g.phase="intro";g.tick=36;g.wait=84;
    g.p[0].x=197;g.p[1].x=282;g.p.forEach((f:any)=>{f.previous=f.blade=w.pose(f)});
    w.resetEffects();w.scene(c.getContext("2d"),g,630,["Player","Karasu · Master"],false,false,false);
    return c.toDataURL();
  }));
  save("grandmaster-aura", await page.evaluate(() => {
    const w=window as any,c=document.createElement("canvas");c.width=960;c.height=540;
    const g=w.create(0,9,false,17,3,[0,0]);g.zenNight=true;g.phase="fight";g.tick=248;g.wait=0;
    g.p[0].x=204;g.p[1].x=270;g.p[1].hp=24;g.p.forEach((f:any)=>{f.previous=f.blade=w.pose(f)});
    w.resetEffects();w.scene(c.getContext("2d"),g,4120,["Player","Karasu · Master"],false,false,false);
    return c.toDataURL();
  }));
  save("grandmaster-teleport", await page.evaluate(() => {
    const w=window as any,c=document.createElement("canvas");c.width=960;c.height=540;
    const g=w.create(0,9,false,17,3,[0,0]);g.zenNight=true;g.phase="fight";g.tick=540;g.wait=0;
    Object.assign(g.p[0],{x:210,y:231,platform:0});Object.assign(g.p[1],{x:120,y:179,platform:1,state:"masterAppear",t:2});
    g.p.forEach((f:any)=>{f.previous=f.blade=w.pose(f)});g.events=[{i:1,type:"masterReappear",x:120,y:179,value:0}];
    w.resetEffects();w.captureEffects(g);w.scene(c.getContext("2d"),g,4120,["Player","Karasu · Master"],false,false,false);
    return c.toDataURL();
  }));
  save("grandmaster-combo-stamp", await page.evaluate(() => {
    const w=window as any,c=document.createElement("canvas");c.width=960;c.height=540;
    const g=w.create(0,9,false,17,3,[0,0]);g.zenNight=true;g.phase="fight";g.tick=604;g.wait=0;
    Object.assign(g.p[0],{x:218,y:231,platform:0});Object.assign(g.p[1],{x:274,y:231,platform:0,state:"idle"});
    g.p.forEach((f:any)=>{f.previous=f.blade=w.pose(f)});g.events=[{i:1,type:"masterComboFinish",x:218,y:231,value:5}];
    w.resetEffects();w.captureEffects(g);w.scene(c.getContext("2d"),g,4120,["Player","Karasu · Master"],false,false,false);
    return c.toDataURL();
  }));
  save("kaze-gale-infinite", await page.evaluate(() => {
    const w=window as any,c=document.createElement("canvas");c.width=960;c.height=540;
    const g=w.create(7,0,false,1,3,[0,0]);g.phase="fight";
    w.scene(c.getContext("2d"),g,420,["Kaze","Rei"],false,false,false);
    return c.toDataURL();
  }));
  save("gale-air-hold", await page.evaluate(() => {
    const w = window as any, c = document.createElement("canvas");
    c.width = 960; c.height = 540;
    const g = w.create(7, 0, true, 1);
    g.phase = "fight"; g.p[0].x = 205; g.p[1].x = 229;
    g.p.forEach((f: any) => { f.y = 182; f.platform = -1; f.vy = 2.4; f.state = "fall"; f.previous = f.blade = w.pose(f); });
    w.resetEffects();
    w.step(g, w.K.dash | w.K.shield, 0); w.captureEffects(g);
    for (let frame = 0; frame < 20 && !g.p[0].galeHit; frame++) { w.step(g, 0, 0); w.captureEffects(g); }
    while (g.stop) { w.step(g, 0, 0); w.captureEffects(g); }
    for (let frame = 0; frame < 4; frame++) { w.step(g, 0, 0); w.captureEffects(g); }
    w.scene(c.getContext("2d"), g, g.tick * 16.67, ["Kaze", "Rei"], false, false, false);
    return c.toDataURL();
  }));
  save("gale-active", await page.evaluate(() => {
    const w = window as any, c = document.createElement("canvas");
    c.width = 960; c.height = 540;
    const g = w.create(7, 0, true, 1);
    g.phase = "fight"; g.p[0].x = 205; g.p[1].x = 246;
    g.p[0].state = "dash"; g.p[0].move = "gale"; g.p[0].t = 5; g.p[0].platform = 0;
    g.p.forEach((f: any) => { f.y = 231; f.previous = f.blade = w.pose(f); });
    w.scene(c.getContext("2d"), g, 920, ["Kaze", "Rei"], false, false, false);
    return c.toDataURL();
  }));
  save("gale-air-platform", await page.evaluate(() => {
    const w = window as any, c = document.createElement("canvas");
    c.width = 960; c.height = 540;
    const g = w.create(7, 1, true, 1);
    g.phase = "fight"; g.p[0].x = 205; g.p[1].x = 267;
    g.p[0].y = 190; g.p[0].platform = 1; g.p[0].state = "galePlant"; g.p[0].left = w.rules.galeForce.plantLag - 7;
    g.galePlatforms = [{ owner: 0, x: 183, y: 190, w: 44 }];
    g.platforms = g.platforms.concat(g.galePlatforms);
    g.p.forEach((f: any) => { f.y = f.id === 7 ? 190 : 231; f.previous = f.blade = w.pose(f); });
    w.scene(c.getContext("2d"), g, 920, ["Kaze", "Aki"], false, false, false);
    return c.toDataURL();
  }));
  save("angel", await page.evaluate(() => {
    const w = window as any, c = document.createElement("canvas");
    c.width = 960; c.height = 540;
    const g = w.create(0, 1, true, 8);
    g.phase = "end"; g.winner = 1;
    g.p[0].state = "ko"; g.p[0].t = 22;
    g.p[1].state = "victory";
    return (w.scene(c.getContext("2d"), g, 400, ["Rei", "Aki"], false, false, false), c.toDataURL());
  }));
  for (const face of [-1, 1]) {
    const data = await page.evaluate((dir) => {
      const w = window as any,
        sheet = document.createElement("canvas");
      sheet.width = 936;
      sheet.height = 12 * 108;
      const c = sheet.getContext("2d")!;
      c.fillStyle = "#262137";
      c.fillRect(0, 0, sheet.width, sheet.height);
      Object.keys(w.moves).forEach((key, row) => {
        const m = w.moves[key];
        c.fillStyle = "#fbd485";
        c.font = "15px monospace";
        c.fillText(key, 10, row * 108 + 54);
        for (let j = 0; j < 3; j++) {
          const f = w.create(row % 3, 0, true, 1).p[0];
          f.t = m.startup + [1, Math.ceil(m.active / 2), m.active][j];
          f.move = key;
          f.state = "attack";
          f.face = dir;
          f.platform = m.lag ? -1 : 0;
          f.duck = key === "low";
          f.vx = dir * 2;
          f.x = 0;
          f.y = 0;
          f.previous = w.pose({ ...f, x: -f.vx, t: f.t - 1 });
          f.blade = w.pose(f);
          if (!f.blade.active) throw Error(key);
          for (let k = 0; k < 2; k++) {
            c.save();
            c.translate(155 + j * 280 + k * 124, row * 108 + 68);
            w.drawFighter(c, f, 300, false);
            if (k) w.geometry(c, f);
            c.restore();
          }
        }
        c.fillStyle = "#514666";
        c.fillRect(0, row * 108 + 107, 936, 1);
      });
      return sheet.toDataURL();
    }, face);
    save(face === 1 ? "blades-right" : "blades-left", data);
  }
  // Capture actual hit events and movement from normal input, never forced HP or hits.
  const shots = await page.evaluate(() => {
    const w = window as any,
      c = document.createElement("canvas"),
      out: Record<string, string> = {};
    c.width = 960;
    c.height = 540;
    const ctx = c.getContext("2d");
    for (let seed = 1; seed < 25 && Object.keys(out).length < 4; seed++) {
      const g = w.create(seed % 7, (seed + 1) % 7, false, seed % 9),
        a = w.bot(2, seed),
        b = w.bot(2, 120 + seed);
      w.resetEffects();
      for (let n = 0; n < 5000 && g.phase !== "over"; n++) {
        w.step(g, a(g, 0), b(g, 1));
        w.captureEffects(g);
        const label = g.events.some((e: any) => e.type === "sweet")
          ? "sweet"
          : g.p.some((f: any) => f.state === "escape" && f.t === 4)
            ? "escape"
            : g.p.some((f: any) => f.platform < 0 && f.blade.active)
              ? "aerial"
              : g.events.some((e: any) => e.type === "block")
                ? "guard"
                : "";
        if (label && !out[label]) {
          w.scene(ctx, g, n * 16.67, ["P1", "P2"], false, false, false);
          out[label] = c.toDataURL();
        }
      }
    }
    return out;
  });
  for (const [k, v] of Object.entries(shots)) save(k, v);
  console.log("Captured", Object.keys(shots));
  await page.evaluate(() => {
    const w = window as any,
      c = document.createElement("canvas");
    c.width = 960;
    c.height = 540;
    document.body.style.margin = "0";
    document.body.append(c);
    const g = w.create(1, 2, true, 1);
    w.resetEffects();
    w.motion = (n: number) => {
      const input =
        n === 0
          ? 2
          : n === 1
            ? 0
            : n < 10
              ? 2
              : n < 15
                ? 18
                : n < 22
                  ? 2
                  : n === 22
                    ? 34
                    : n === 34
                      ? 8
                      : n < 54
                        ? 0
                        : n < 80
                          ? 1
                          : n === 80
                            ? 17
                            : n === 90
                              ? 33
                              : 0;
      w.step(g, input, 0);
      w.captureEffects(g);
      w.scene(
        c.getContext("2d"),
        g,
        16.67 * n,
        ["Aki", "Ren"],
        false,
        false,
        false,
      );
      return c.toDataURL();
    };
  });
  const frames = await page.evaluate(async () => {
    const w = window as any,
      c = document.querySelector("canvas")!,
      strip = document.createElement("canvas");
    strip.width = 960;
    strip.height = 9 * 270;
    const ctx = strip.getContext("2d")!;
    const stream = c.captureStream(60),
      chunks: Blob[] = [];
    const rec = new MediaRecorder(stream, { mimeType: "video/webm" });
    rec.ondataavailable = (e) => chunks.push(e.data);
    const done = new Promise<string>((resolve) => {
      rec.onstop = () => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result));
        r.readAsDataURL(new Blob(chunks));
      };
    });
    rec.start();
    for (let n = 0; n < 126; n++) {
      await new Promise(requestAnimationFrame);
      w.motion(n);
      if (n % 7 === 0)
        ctx.drawImage(
          c,
          ((n / 7) % 2) * 480,
          Math.floor(n / 14) * 270,
          480,
          270,
        );
    }
    rec.stop();
    return [strip.toDataURL(), await done];
  });
  save("movement", frames[0]);
  writeFileSync(
    dir + "movement.webm",
    Buffer.from(frames[1].split(",")[1], "base64"),
  );
} finally {
  await browser.close();
}
