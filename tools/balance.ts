import { create, step, roster, moves } from "../shared/sim";
import { stages } from "../shared/stage";
import { bot } from "../shared/cpu";
import { writeFileSync } from "node:fs";
const trials = Number(process.argv[2] || 24);
const totals: Record<string, number> = {},
  uses: Record<string, number> = {},
  damage: Record<string, number> = {};
const matrix = () => roster.map(() => roster.map(() => 0));
const played = matrix(),
  wins = matrix(),
  maps = stages.map(() => ({
    games: 0,
    ticks: 0,
    rounds: 0,
    win: roster.map(() => 0),
    count: roster.map(() => 0),
  }));
let max = 0,
  stalls = 0,
  timeouts = 0,
  live = 0,
  rounds = 0,
  n = 0;
for (let j = 0; j < trials * roster.length * roster.length * stages.length; j++) {
  const a = j % roster.length,
    b = Math.floor(j / roster.length) % roster.length,
    k = Math.floor(j / (roster.length * roster.length)) % stages.length;
  const g = create(a, b, false, k),
    cpu = [bot(2, j + 3457), bot(2, j + 12345)];
  const m = maps[k];
  let ticks = 0;
  while (g.phase !== "over" && g.tick < 26000) {
    const [f, h] = g.p,
      u = f.stats.dealt,
      v = h.stats.dealt,
      w = f.move,
      z = h.move;
    if (g.phase === "fight") ticks++;
    step(g, cpu[0](g, 0), cpu[1](g, 1));
    if (g.phase === "end" && g.timer === 0 && g.wait === 100) timeouts++;
    if (g.phase !== "fight") continue;
    for (const x of g.p) {
      max = Math.max(max, x.combo);
      if (x.t === 1 && x.move && !g.stop)
        uses[x.move] = (uses[x.move] || 0) + 1;
    }
    if (f.stats.dealt > u) damage[w] = (damage[w] || 0) + f.stats.dealt - u;
    if (h.stats.dealt > v) damage[z] = (damage[z] || 0) + h.stats.dealt - v;
  }
  if (g.phase !== "over") {
    console.warn("stalled", j);
    stalls++;
    continue;
  }
  n++;
  m.games++;
  m.ticks += ticks;
  live += ticks;
  rounds += g.wins[0] + g.wins[1];
  m.rounds += g.wins[0] + g.wins[1];
  for (const [i, c, d] of [
    [0, a, b],
    [1, b, a],
  ]) {
    played[c][d]++;
    m.count[c]++;
    if (g.winner === i) {
      wins[c][d]++;
      m.win[c]++;
    }
    for (const [key, value] of Object.entries(g.p[i].stats))
      totals[key] = (totals[key] || 0) + value;
  }
}
const pct = (a: number, b: number) => Math.round((1000 * a) / b) / 10 + "%";
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const report = `# Sword balance study

${n} completed seeded Hard CPU matches, ${trials} per ordered pairing on each stage. ${rounds} scored rounds. ${stalls} reached the 26,000 tick harness cap. ${timeouts} timeout finishes. Longest observed hit chain ${max}. Live seconds including freezes averaged ${(live / n / 60).toFixed(1)} per match and ${(live / rounds / 60).toFixed(1)} per scored round.

| Win rate | ${roster.map((r) => r.name).join(" | ")} | Overall |
|---|${roster.map(() => "---|").join("")}---|
${roster.map((r, i) => "| " + r.name + " | " + wins[i].map((w, j) => pct(w, played[i][j])).join(" | ") + " | " + pct(sum(wins[i]), sum(played[i])) + " |").join("\n")}

| Stage | ${roster.map((r) => r.name).join(" | ")} | Live seconds / round |
|---|${roster.map(() => "---|").join("")}---|
${maps.map((m, i) => "| " + stages[i] + " | " + m.win.map((w, j) => pct(w, m.count[j])).join(" | ") + " | " + (m.ticks / m.rounds / 60).toFixed(1) + " |").join("\n")}

| Attack | Starts | Damage |
|---|---|---|
${Object.keys(moves)
  .map(
    (w) => "| " + w + " | " + (uses[w] || 0) + " | " + (damage[w] || 0) + " |",
  )
  .join("\n")}

Damage by move excludes finishing blows on the round transition. Lifetime totals below include them.

| Metric | Total |
|---|---|
${Object.entries(totals)
  .map(([k, v]) => "| " + k + " | " + v + " |")
  .join("\n")}
`;
console.log(report);
writeFileSync("docs/RESULTS.md", report);
