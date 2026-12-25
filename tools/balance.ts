import { create, step, roster } from "../shared/sim";
import { bot, styles } from "../shared/cpu";
import { writeFileSync } from "node:fs";
const n = Number(process.argv[2] || 2304);
let ticks = 0,
  rounds = 0,
  clanks = 0,
  unfinished = 0;
const totals: Record<string, number> = {},
  wins = Array(8).fill(0),
  games = Array(8).fill(0);
const matrix = () => roster.map(() => roster.map(() => 0));
const played = matrix(),
  won = matrix();
const start = performance.now();
for (let j = 0; j < n; j++) {
  const a = j % 6,
    b = Math.floor(j / 6) % 6,
    x = Math.floor(j / 36) % 8,
    y = Math.floor(j / 288) % 8;
  const g = create(a, b),
    u = bot(2, x, j + 1),
    v = bot(2, y, j + 12345);
  while (g.phase !== "over" && g.tick < 36000) {
    step(g, u(g, 0), v(g, 1));
    if (g.events.some((e) => e.type === "clank")) clanks++;
    if (g.phase === "fight") ticks++;
  }
  if (g.phase !== "over") {
    console.warn("unfinished", j, x, y);
    unfinished++;
    continue;
  }
  rounds += g.wins[0] + g.wins[1];
  for (const [i, c, d, s] of [
    [0, a, b, x],
    [1, b, a, y],
  ]) {
    played[c][d]++;
    games[s]++;
    if (i === g.winner) {
      won[c][d]++;
      wins[s]++;
    }
    for (const [key, value] of Object.entries(g.p[i].stats))
      totals[key] = (totals[key] || 0) + value;
  }
}
const pct = (a: number, b: number) =>
  b ? Math.round((a / b) * 100) + "%" : "—";
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const report = `# Headless balance study

${n} seeded Hard vs Hard matches, ${unfinished} unfinished at 36,000 ticks. ${rounds} scored rounds. Live seconds per match ${(ticks / 60 / n).toFixed(1)}, per scored round ${(ticks / 60 / rounds).toFixed(1)} including replays. ${clanks} clashes. Ran in ${((performance.now() - start) / 1000).toFixed(1)} seconds.

Row win rate against column, mirrors counted on both sides.

| Fighter | ${roster.map((r) => r.name).join(" | ")} | Overall |
|---|---|---|---|---|---|---|---|
${roster.map((r, i) => "| " + r.name + " | " + won[i].map((w, j) => pct(w, played[i][j])).join(" | ") + " | " + pct(sum(won[i]), sum(played[i])) + " |").join("\n")}

Style win rates across all pairings

${styles.map((s, i) => "- " + s + " " + pct(wins[i], games[i])).join("\n")}

Both sides combined. Corner counts damage near walls.

| Measure | Total | Per match |
|---|---|---|
${Object.entries(totals)
  .map(([k, v]) => "| " + k + " | " + v + " | " + (v / n).toFixed(2) + " |")
  .join("\n")}
`;
console.log(report);
writeFileSync("docs/RESULTS.md", report);
