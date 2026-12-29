import "./style.css";
import { create, step, roster, schools, schoolPassives, fighterConfig, fighterStats, bladeMultiplier, presetRules, rulesetNames, rules, karasuId } from "../shared/sim";
import type { MatchRules, RulesetId } from "../shared/api";
import type { Game } from "../shared/api";
import { bot, grandmaster } from "../shared/cpu";
import {
  thumbnail,
  scene,
  portrait,
  schoolEmblem,
  captureEffects,
  resetEffects,
} from "./art";
import { Net, account, type Profile } from "./net";
import { ShieldPunisherDummy } from "./training-dummy";
import { dojoChallenges, dojoTrialsCleared, newDojoRun, observeDojo, type DojoChallenge, type DojoCategory, type DojoRun } from "./dojo";
import { createDojoOpponent } from "./dojo-opponent";
import { zenCourtyardStage, zenGardenStage } from "../shared/stage";
const $ = (id: string) => document.getElementById(id)!;
const ctx = ($("arena") as HTMLCanvasElement).getContext("2d")!,
  ui = $("ui"),
  bar = $("bar"),
  stage = $("stage"),
  modal = document.querySelector("dialog")!;
const staticHosted =
  (location.hostname.endsWith(".chatgpt.site") &&
    document.querySelector('meta[name="pace-runtime"]')?.getAttribute("content") !== "worker") ||
  new URLSearchParams(location.search).has("static-host");
const accountUnavailable = staticHosted || document.querySelector('meta[name="pace-runtime"]')?.getAttribute("content") === "worker";
const glyphs = [
  "11111110 11111111 11000011 11000011 11111111 11111110 11000000 11000000 11000000",
  "00111100 01111110 11100111 11000011 11000011 11111111 11111111 11000011 11000011",
  "01111111 11111111 11000000 11000000 11000000 11000000 11000000 11111111 01111111",
  "11111111 11111111 11000000 11111110 11111110 11000000 11000000 11111111 11111111",
];
const logo = glyphs
  .map((rows, i) =>
    rows
      .split(" ")
      .map((r, y) =>
        [...r]
          .map((p, x) =>
            p === "1"
              ? `M${x + i * 9 + 5 + Math.floor((8 - y) / 3)} ${y}h1v1h-1z`
              : "",
          )
          .join(""),
      )
      .join(""),
  )
  .join("");
$("brand").innerHTML =
  `<svg role="img" aria-label="PACE" viewBox="0 0 46 11" shape-rendering="crispEdges"><path fill="#763932" transform="translate(-1 2)" d="${logo}"/><path fill="#e7753f" transform="translate(0 1)" d="${logo}"/><path fill="#ffefd0" d="${logo}"/><path fill="#ffb053" d="M1 3h4v1H1zM0 5h4v1H0zM42 3h4v1h-4zM41 5h4v1h-4z"/></svg>`;
const icons = [
  "003c4281a5a581423c",
  "007e42425a42427e18",
  "003c4299a5a599423c",
  "00ff81d581ab81bdff",
  "00185a7e66667e5a18",
  "003c24243c004281ff",
];
function icon(i: number) {
  return (
    '<svg class="icon" aria-hidden="true" viewBox="0 0 8 9">' +
    icons[i]
      .match(/../g)!
      .map((n, y) =>
        [...parseInt(n, 16).toString(2).padStart(8, "0")]
          .map((p, x) =>
            p === "1" ? `<rect x="${x}" y="${y}" width="1" height="1"/>` : "",
          )
          .join(""),
      )
      .join("") +
    "</svg>"
  );
}
const btn = (a: string, title: string, c = "") =>
  `<button type="button" class="${c}" data-action="${a}">${title}</button>`;
const tenguFace = (still: boolean) => `<div class="tenguFace ${still ? "still" : "speaking"}" role="img" aria-label="Karasu Tengu, master of the three schools"><svg viewBox="0 0 32 32" shape-rendering="crispEdges" aria-hidden="true"><rect x="1" y="2" width="30" height="28" fill="#17191d"/><path d="M3 15 2 7l5 3 1-7 6 5 2-6 4 7 6-6 1 8 4-3-3 13-5 8H9l-5-8z" fill="#090c10"/><path d="M6 12 9 8l2 2 4-6 3 5 4-4 2 5 3 2-2 13-6 5H11l-5-6z" fill="#292b2d"/><path d="m7 14 7-3 3 2-3 3H8zm18 0-7-3-3 2 3 3h7z" fill="#c6a85b"/><path d="m9 14 4-1 1 2-5 1zm14 0-4-1-1 2 5 1z" fill="#76c2a6"/><path d="m15 14 2-2 2 3-1 4 6 4-7 2-7-2 6-4-2-2z" fill="#be8747"/><path d="M7 22h7l3 2 3-2h6l-4 6-5 2-6-2z" fill="#111317"/><g class="tenguJaw"><path d="M11 23h10l-1 5-4 2-4-2z" fill="#242323"/><path d="M14 26h5l-2 2z" fill="#bd665f"/></g><path d="m5 17 2 8-3 1-2-7zm22 0-2 8 3 1 2-7z" fill="#15171a"/><path d="M2 28h28v2H2z" fill="#bca15c"/><path d="M7 29h5m8 0h5" stroke="#70bda1" stroke-width="1"/></svg></div>`;
const options = (items: string[], i: number) =>
  items
    .map(
      (s, j) =>
        `<option value="${j}" ${i === j ? "selected" : ""}>${s}</option>`,
    )
    .join("");
import { stages } from "../shared/stage";
import { pose } from "../shared/geometry";
import { K } from "../shared/api";
import { inputMask, physicalCode } from "../shared/input";
import { unlock, playCue } from "./sfx";
import {
  prepareTutorial,
  tutorialLessons,
  tutorialCue,
  tutorialStatus,
  tutorialOpponentInput,
  updateTutorial,
  type TutorialLesson,
  type TutorialRun,
  type TutorialSection,
} from "./tutorial";
const defaults =
  "ArrowLeft ArrowRight ArrowUp ArrowDown KeyZ KeyX ShiftLeft Escape KeyR KeyH KeyP KeyF KeyT KeyC".split(
    " ",
  );
const labels =
  "Left Right Up Down Jump Attack Shield Menu Reset Heal Pause Frame Tools".split(
    " ",
  );
labels.push("Dash key");
const pref = {
  keys: defaults.slice(),
  motion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  level: 1,
  volume: 54,
  pixels: true,
  dashMode: "tap" as "tap" | "key",
  comboCounter: false,
  bestOf: 3 as 1 | 3 | 5,
  costume: 0,
  tutorialAdded: [] as string[],
  tutorialDone: [] as string[],
  dojoMedals: {} as Record<string, { medal: number; mastery?: boolean; flawless?: boolean; best?: number; damage?: number }>,
};
try {
  const s = JSON.parse(localStorage.pace || "{}");
  if (
    Array.isArray(s.keys) &&
    (s.keys.length === defaults.length || s.keys.length === defaults.length - 1) &&
    s.keys.every(
      (k: unknown) => typeof k === "string" && /^[A-Za-z0-9]+$/.test(k),
    )
  )
    pref.keys = [...s.keys];
  if (Array.isArray(s.keys) && s.keys.length === defaults.length - 1)
    pref.keys.push(defaults[13]);
  for (const k of ["motion", "pixels", "comboCounter"] as const)
    if (typeof s[k] === "boolean") pref[k] = s[k];
  if ([0, 1, 2, 3].includes(s.level)) pref.level = s.level;
  if (Number.isInteger(s.volume) && s.volume >= 0 && s.volume <= 100)
    pref.volume = s.volume;
  if (s.dashMode === "key" || s.dashMode === "tap") pref.dashMode = s.dashMode;
  if (s.bestOf === 5 || s.bestOf === 3) pref.bestOf = s.bestOf;
  if (Number.isInteger(s.costume) && s.costume >= 0 && s.costume < 4) pref.costume = s.costume;
  if (Array.isArray(s.tutorialAdded))
    pref.tutorialAdded = s.tutorialAdded.filter((id: unknown) => typeof id === "string");
  if (Array.isArray(s.tutorialDone))
    pref.tutorialDone = s.tutorialDone.filter((id: unknown) => typeof id === "string");
  if (s.dojoMedals && typeof s.dojoMedals === "object" && !Array.isArray(s.dojoMedals)) {
    pref.dojoMedals = s.dojoMedals;
    delete pref.dojoMedals.unbroken;
    delete pref.dojoMedals.breadth;
  }
} catch {}
function save() {
  try {
    localStorage.pace = JSON.stringify(pref);
  } catch {
    notice("Settings will last until reload");
  }
}
const karasuUnlocked = () => tutorialLessons.length > 0 && tutorialLessons.every((lesson) => pref.tutorialDone.includes(lesson.id));
const key = (i: number) =>
  (pref.keys[i] ?? defaults[i] ?? "")
    .replace(/^(Digit|Key|Arrow)/, "")
    .replace("Escape", "Esc")
    .replace("ShiftLeft", "Shift");
const levels = ["Easy", "Normal", "Hard", "Expert"];
let profile: Profile | null = null,
  net: Net | null = null,
  selected = 1,
  enemy = 0,
  arena = 0,
  mode = "",
  game: Game | null = null,
  ai = bot(),
  paused = false,
  bind = -1,
  press = 0,
  seed = 1,
  ended = false,
  tutorialSection: TutorialSection = "movement",
  tutorialLesson: TutorialLesson | null = null,
  tutorialRun: TutorialRun | null = null,
  tutorialView: TutorialCategory = "fundamentals",
  dojoCategory: DojoCategory = "Precision",
  dojoChallenge: DojoChallenge | null = null,
  dojoRun: DojoRun | null = null,
  dojoOpponent: (g: Game) => number = () => 0,
  dojoBestOf = 0,
  tutorialSlow = false,
  tutorialStepMode = false,
  tutorialDemoFrames: number[] | null = null,
  tutorialDemoIndex = 0,
  tutorialRecording: number[] = [];
const tutorialDemos = new Map<string, number[]>();
let matchRules: MatchRules = presetRules("standard");
const preview = create(0, 2, true, 1);
preview.p.forEach((f, i) => {
  f.x = i ? 312 : 168;
  f.previous = f.blade = pose(f);
});
const train = {
  dummy: 0,
  attack: 0,
  interval: 65,
  boxes: false,
  shield: false,
  di: "none" as NonNullable<TutorialLesson["dummyDI"]>,
  galeCharges: 5,
  infiniteGale: false,
};
const shieldDummy = new ShieldPunisherDummy();
let damage = 0,
  combo = 0,
  adv = 0,
  toastTimer = 0;
const down = new Set<string>();
function clear() {
  down.clear();
  press = 0;
}
function close() {
  bind = -1;
  modal.close();
  modal.innerHTML = "";
  clear();
}
function notice(s: string) {
  $("toast").textContent = s;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => ($("toast").textContent = ""), 2400);
}
function popup(title: string, s: string, back = "close") {
  clear();
  modal.innerHTML = `<h2>${title}</h2><div class="stack">${s}${btn(back, back === "close" && game ? "Resume" : "Back", "plain")}</div>`;
  if (!modal.open) modal.showModal();
}
modal.oncancel = (e) => {
  e.preventDefault();
  close();
};
function home() {
  close();
  $("tenguCoach")?.remove();
  net?.close();
  net = null;
  game = null;
  mode = "";
  tutorialLesson = null;
  tutorialRun = null;
  dojoChallenge = null; dojoRun = null;
  paused = ended = false;
  stage.className = "";
  bar.innerHTML = "";
  history.replaceState(null, "", "/");
  ui.innerHTML =
    "<nav>" +
    ["Play Online", "Play CPU", "Training", "Tutorial", "Dojo"]
      .map((s, i) =>
        btn(["online", "cpu", "training", "tutorial", "dojo"][i], icon(i % icons.length) + s, i ? "" : "primary"),
      )
      .join("") +
    "</nav><footer>" +
    ["Settings", "Account"].map((s, i) => btn(s, icon(i + 4) + s)).join("") +
    "</footer>";
}
type TutorialCategory = "fundamentals" | "advanced" | "spacing" | "combos" | "di" | "pressure" | "defense" | "mastery";
const tutorialCategories: TutorialCategory[] = ["fundamentals","advanced","spacing","combos","di","pressure","defense","mastery"];
function categoryOfLesson(lesson: TutorialLesson): TutorialCategory {
  if(lesson.fighter!==undefined)return "mastery";
  if(lesson.dummyDI)return "di";
  if(lesson.section==="movement")return ["move-turn","short-hop","full-double"].includes(lesson.id)?"fundamentals":"advanced";
  return ({spacing:"spacing",combos:"combos",pressure:"pressure",defense:"defense",movement:"fundamentals"} as const)[lesson.section];
}
function courseLessons(category: TutorialCategory) {
  return tutorialLessons.filter(
    (lesson) =>
      categoryOfLesson(lesson) === category &&
      (!lesson.optional || pref.tutorialAdded.includes(lesson.id)),
  );
}
function tutorialHub(category: TutorialCategory = tutorialView) {
  close();
  $("tenguCoach")?.remove();
  game = null;
  mode = "tutorial";
  tutorialLesson = null;
  tutorialRun = null;
  tutorialView = category;
  ended = paused = false;
  stage.className = "select tutorial";
  bar.innerHTML = "";
  const all = tutorialLessons.filter((lesson) => categoryOfLesson(lesson) === category);
  const active = courseLessons(category);
  const completed = active.filter((lesson) => pref.tutorialDone.includes(lesson.id)).length;
  const courseCopy: Record<TutorialCategory, [string, string, string]> = {
    fundamentals: ["Fundamentals", "Start with movement", "Learn direction, jump timing, and your first air jump."],
    advanced: ["Advanced Movement", "Route through the air", "Dash, drift, fastfall, and move between platforms."],
    combos: ["Combos", "Turn clean hits into a route", "Confirm a hit, build the chain, chase launches and juggle."],
    spacing: ["Spacing", "Make the blade meet at your range", "Practice tip and hilt contact without giving up position."],
    di: ["DI & Adaptation", "Read the launch and adjust", "The dummy changes DI. Move to the new path before your follow-up."],
    pressure: ["Shield pressure", "Make guard a decision", "Place the blade carefully, create repeated pressure, and recognize a weakening shield."],
    defense: ["Shield defense", "Block, read, and punish", "Practice dash and jump exits, then attack into varied CPU recovery."],
    mastery: ["Character Mastery", "Use each fighter's edge", "Practice a personal strength, weakness or school passive in a real route."],
  };
  const copy = courseCopy[category];
  ui.innerHTML = `<header class="courseHeader"><p class="eyebrow">PACE · PRACTICE</p><h1>Tutorial</h1><p>Learn a skill, try it on the terrace, and repeat any lesson whenever you like.</p></header>
    <nav class="courseTabs">${tutorialCategories.map((id) => btn("course-" + id, courseCopy[id][0], category === id ? "active" : "")).join("")}</nav>
    <section class="courseIntro"><div><h2>${copy[1]}</h2><p>${copy[2]}</p></div><strong>${completed} / ${active.length} complete</strong></section>
    <div class="lessonCards">${all.map((lesson, i) => {
      const added = !lesson.optional || pref.tutorialAdded.includes(lesson.id);
      const done = pref.tutorialDone.includes(lesson.id);
      return `<article class="lessonCard ${added ? "" : "notAdded"}"><div class="lessonCardTop"><small>${lesson.subtitle}</small><b>${done ? "DONE" : lesson.optional ? "OPTIONAL" : String(i + 1).padStart(2, "0")}</b></div><h3>${lesson.title}</h3><p>${lesson.objective}</p><div class="lessonCardActions">${lesson.optional ? btn("toggle-lesson-" + lesson.id, added ? "Remove drill" : "Add to course", added ? "plain" : "") : ""}${added ? btn("start-lesson-" + lesson.id, done ? "Practice again" : "Start lesson", "primary") : ""}</div></article>`;
    }).join("")}</div>
    <footer class="courseFooter">${btn("home", "Main menu")}</footer>`;
}
function dojoHub(category: DojoCategory = dojoCategory) {
  close();
  game = null; ended = paused = false; mode = "dojo"; dojoChallenge = null; dojoRun = null; dojoOpponent = () => 0; dojoCategory = category;
  stage.className = "select dojoHub"; bar.innerHTML = ""; $("tenguCoach")?.remove();
  const categories: DojoCategory[] = ["Precision", "Movement", "Offense", "Defense", "Trials"];
  const list = dojoChallenges.filter((c) => c.category === category);
  const totalGold = Object.values(pref.dojoMedals).filter((v) => v.medal === 3).length;
  ui.innerHTML = `<header class="courseHeader"><p class="eyebrow">PACE · DOJO</p><h1>Dojo</h1><p>Choose a trial. Every school and every technique is available from the start.</p></header><nav class="courseTabs">${categories.map((c) => btn("dojoCategory-" + c, c, category === c ? "active" : "")).join("")}</nav><section class="courseIntro"><div><h2>${category}</h2><p>${list.length} challenges · ${totalGold} gold medals earned</p></div>${list.some(c=>c.kind==="duel"&&c.id!=="grandmaster")?`<label>CPU difficulty<select id="level">${options(levels, pref.level)}</select></label>`:""}</section><div class="lessonCards dojoCards">${list.map((c) => {const save=pref.dojoMedals[c.id], medal=save?.medal?( ["","BRONZE","SILVER","GOLD"][save.medal]):"—";return `<article class="lessonCard"><div class="lessonCardTop"><small>${c.id==="grandmaster"?"FINAL TRIAL":c.kind === "fixed" ? "FIXED CHALLENGE" : "CPU DUEL"}</small><b class="${save?.medal===3?"goldMedal":""}">${medal}${save?.mastery?" · MASTER":""}</b></div><h3>${c.name}</h3><p>${c.objective}</p><small>${c.fighter !== undefined ? "Required fighter: " + roster[c.fighter].name + " · " : ""}${save?.best ? "Best time: " + save.best + "f · " : ""}${save ? "Damage taken: " + (save.damage ?? 0) : "Not cleared"}</small><div class="lessonCardActions">${btn("dojoStart-"+c.id, save?"Retry":"Begin", "primary")}</div></article>`}).join("")}</div><footer class="courseFooter">${btn("home", "Main menu")}</footer>`;
  const fighterLabel=document.createElement("label"); fighterLabel.textContent="Fighter";
  const fighterSelect=document.createElement("select"); fighterSelect.id="dojoFighter";
  fighterSelect.innerHTML=options(roster.map((f)=>f.name),selected);
  fighterLabel.append(fighterSelect); ui.querySelector(".courseIntro")?.append(fighterLabel);
}
function startDojo(id: string, confirmed = false) {
  const c=dojoChallenges.find((x)=>x.id===id); if(!c)return;
  if (c.id === "grandmaster" && !confirmed && !dojoTrialsCleared(pref.dojoMedals)) {
    return popup("Face Karasu already?", `<p>You still have Dojo trials left. Challenge the Grandmaster now?</p>${btn("confirmKarasu", "Fight Karasu", "primary")}`);
  }
  dojoChallenge=c; dojoRun=null; mode="dojo"; close(); resetEffects(); paused=ended=false;
  const master=c.id==="grandmaster";
  if(master&&selected===karasuId)selected=0;
  if(master){const cpu=grandmaster(++seed);dojoOpponent=(g)=>cpu(g,1);}
  else dojoOpponent=createDojoOpponent(c,pref.level,++seed);
  if(c.fighter!==undefined) selected=c.fighter;
  if(c.id==="distance"&&selected!==0&&selected!==2)selected=0;
  if(c.metric==="streakWin")enemy=0;
  const stageId=master?zenCourtyardStage:["high","movement"].includes(c.metric)?0:zenGardenStage;
  arena=stageId; stage.className="play dojoPlay"; ui.innerHTML=""; damage=combo=adv=0;
  game=create(selected, master?karasuId:c.kind==="duel"?enemy:0, master?false:c.kind==="fixed", stageId, master?3:c.kind==="duel"?1:pref.bestOf, [pref.costume,0]);
  game.zenNight=master;
  game.phase=master?"intro":"fight"; game.wait=master?rules.intro:0;
  if(c.kind==="duel"&&!master) { game.wins=[1,1]; game.timer=c.maxFrames??game.timer; }
  if(c.metric==="survivor") game.p[0].hp=1;
  if(c.metric==="reversal") game.p[0].hp=25;
  dojoRun=newDojoRun(game);
  dojoBestOf=dojoRun.best;
  const cue=c.tip;
  $("frame").insertAdjacentHTML("beforeend",`<aside class="tenguCoach" id="tenguCoach">${tenguFace(pref.motion)}<p id="lessonSpeech" aria-live="polite">${cue}</p></aside>`);
  bar.innerHTML=`<section class="lessonHud"><div class="lessonHudCopy"><small>DOJO · ${c.category}</small><h2>${c.name}</h2><strong id="dojoStatus">${master?"KARASU · GRANDMASTER":"0 / "+c.target}</strong><small>${c.objective}</small></div><div class="lessonHudActions">${btn("dojoRetry","Retry")}${btn("dojoHub","Challenges")}${btn("dojoNext","Next challenge")}</div></section>${btn("menu","Menu")}`;
}
function tutorialDI(g: Game, setting: NonNullable<TutorialLesson["dummyDI"]>) {
  const outward=g.p[1].x>=g.p[0].x?K.right:K.left, inward=outward===K.right?K.left:K.right;
  const variants=["none","inward","outward","up","down","upIn","upOut","downIn","downOut"] as const;
  let choice=setting;
  if(setting==="randomCombo") choice=variants[(g.p[1].combo*7+3)%variants.length];
  if(setting==="randomHit") choice=variants[(g.tick*13+g.p[1].combo*5)%variants.length];
  return ({none:0,inward,outward,up:K.up,down:K.down,upIn:K.up|inward,upOut:K.up|outward,downIn:K.down|inward,downOut:K.down|outward,randomCombo:0,randomHit:0} as const)[choice];
}
function completeDojo() {
  if(!dojoChallenge||!dojoRun||dojoRun.done===false)return;
  const old=pref.dojoMedals[dojoChallenge.id], medal=dojoChallenge.kind==="fixed"?3:pref.level===0?1:pref.level===1?2:3, elapsed=Math.max(1,dojoRun.elapsed), candidate={medal:Math.max(old?.medal??0,medal),mastery:!!old?.mastery||dojoChallenge.kind==="duel"&&pref.level===3,best:old?.best?Math.min(old.best,elapsed):elapsed,damage:game?.p[0].stats.received??0};
  pref.dojoMedals[dojoChallenge.id]=candidate; save();
  ended=true;
  bar.innerHTML=`<section class="matchSummary dojoResult"><small>PACE · DOJO · ${dojoChallenge.category}</small><h2>Challenge complete</h2><p>${dojoChallenge.name} · ${dojoChallenge.objective}</p><p>Medal: ${["","Bronze","Silver","Gold"][candidate.medal]}${candidate.mastery?" · Mastery mark":""} · ${elapsed} frames · ${candidate.damage} damage taken</p><div class="row">${btn("dojoRetry","Retry","primary")}${btn("dojoChooseFighter","Change fighter")}${btn("dojoNext","Next challenge")}${btn("dojoHub","Dojo")}</div></section>`;
}
function failDojo(){
  if(!dojoChallenge)return;
  ended=true;
  bar.innerHTML=`<section class="matchSummary dojoResult"><small>PACE · DOJO · ${dojoChallenge.category}</small><h2>Try again</h2><p>${dojoChallenge.name} · ${dojoChallenge.objective}</p><p>No medal earned. Retry resets fighters, timer and challenge counters.</p><div class="row">${btn("dojoRetry","Retry","primary")}${btn("dojoChooseFighter","Change fighter")}${btn("dojoNext","Next challenge")}${btn("dojoHub","Dojo")}</div></section>`;
}
function finishGrandmaster(won: boolean) {
  if (!game) return;
  const old=pref.dojoMedals.grandmaster;
  const flawless=won&&game.p[0].stats.received===0;
  if(won){
    pref.dojoMedals.grandmaster={medal:3,flawless:!!old?.flawless||flawless,best:old?.best?Math.min(old.best,dojoRun?.elapsed||old.best):(dojoRun?.elapsed||0),damage:game.p[0].stats.received};
    save();
  }
  ended=true;
  const medal=won?`Gold${flawless?" · Flawless mastery":""}`:"No medal earned";
  bar.innerHTML=`<section class="matchSummary dojoResult grandmasterResult"><small>PACE · DOJO · FINAL TRIAL</small><h2>${won?"The Grandmaster falls":"The lesson continues"}</h2><p>${medal} · Match ${game.wins[0]}–${game.wins[1]} · ${game.p[0].stats.received} damage taken</p><div class="row">${btn("dojoRetry","Retry","primary")}${btn("dojoChooseFighter","Change fighter")}${btn("dojoHub","Dojo")}</div></section>`;
  close();
}
function tutorialRoute(lesson:TutorialLesson){
  if(lesson.section!=="combos")return "";
  const attack=key(5),jump=key(4),up=key(2),down=key(3),forward=key(1),dash=key(13);
  const routes:Record<string,string>={
    "two-hit":`${attack} → ${attack} (fresh press)`,
    "three-hit":`${attack} → ${attack} → ${attack}`,
    "launch-chase":`${attack} × 3 → ${forward} → ${jump} + ${attack}`,
    "air-juggle":`${jump} → ${up} + ${attack} → ${jump} → ${attack}`,
    "up-tilt-upair":`${up} + ${attack} → ${jump} + ${up} + ${attack}`,
    "dair-up-tilt":`${down} + ${attack} → land → ${up} + ${attack}`,
    "air-string":`${jump} + ${attack} → ${forward} + ${attack}`,
    "tipper-chain":`${forward} + ${attack} → ${attack}`,
    "hilt-chain":`${forward} + ${attack} → ${attack}`,
    "platform-launch-route":`${attack} × 3 → ${dash} / ${jump} → ${attack}`,
    "upair-outward-di":`${up} + ${attack} → ${jump} + ${up} + ${attack} (drift out)`,
    "upair-inward-di":`${up} + ${attack} → ${jump} + ${up} + ${attack} (drift in)`,
    "juggle-up-di":`${jump} → ${up} + ${attack} → ${jump} → re-space`,
    "air-string-outward":`${jump} + ${attack} → ${forward} + ${attack} (drift out)`,
    "dair-di-route":`${down} + ${attack} → land → ${up} + ${attack}`,
  };
  return routes[lesson.id]??"";
}
function startTutorial(id: string) {
  const lesson = tutorialLessons.find((item) => item.id === id);
  if (!lesson || (lesson.optional && !pref.tutorialAdded.includes(id))) return;
  if(lesson.fighter!==undefined) selected=lesson.fighter;
  mode = "tutorial";
  tutorialSection = lesson.section;
  tutorialView = categoryOfLesson(lesson);
  tutorialLesson = lesson;
  close();
  resetEffects();
  paused = ended = false;
  stage.className = "play tutorialPlay";
  ui.innerHTML = "";
  $("tenguCoach")?.remove();
  damage = combo = adv = 0;
  game = create(selected, enemy, true, lesson.stage);
  game.phase = "fight";
  game.wait = 0;
  tutorialRun = prepareTutorial(game, lesson);
  tutorialRecording=[];tutorialDemoFrames=null;tutorialDemoIndex=0;tutorialSlow=false;tutorialStepMode=false;
  const cue = tutorialCue(tutorialRun);
  $("frame").insertAdjacentHTML(
    "beforeend",
    `<aside class="tenguCoach" id="tenguCoach">${tenguFace(pref.motion)}<p id="lessonSpeech" aria-live="polite">${cue}</p></aside>`,
  );
  const route=tutorialRoute(lesson);
  bar.innerHTML = `<section class="lessonHud"><div class="lessonHudCopy"><small>${lesson.subtitle}</small><h2>${lesson.title}</h2><strong id="lessonStatus" aria-live="polite">${tutorialStatus(tutorialRun)}</strong>${route?`<small class="comboRoute">${route}</small>`:""}</div><div class="lessonHudActions">${lesson.section==="combos"?btn("tutorialDemo","Watch Demonstration",tutorialDemos.has(lesson.id)?"":"plain"):""}${btn("tutorialRestart", "Practice / Restart")}${lesson.section==="combos"?btn("tutorialSlow", "Slow Motion"):""}${lesson.section==="combos"?btn("tutorialStepMode", "Step-by-Step"):""}${tutorialStepMode?btn("tutorialStep","Advance 1 Frame"):""}${lesson.section==="combos"?btn("tutorialFullSpeed","Full-Speed Attempt"):""}${btn("tutorialCourse", "Lessons")}${btn("tutorialNext", "Next lesson", "primary")}</div></section>${btn("menu", "Menu")}`;
  bar.querySelector<HTMLButtonElement>('[data-action="tutorialNext"]')!.disabled = true;
}
function nextTutorial() {
  if (!tutorialLesson) return tutorialHub();
  const lessons = courseLessons(tutorialView);
  const next = lessons[lessons.indexOf(tutorialLesson) + 1];
  if (next) startTutorial(next.id);
  else tutorialHub(tutorialView);
}
function controls() {
  popup(
    "Controls",
    `${btn("toggleDashMode", "Dash: " + (pref.dashMode === "key" ? "Key" : "Double tap"))}<div class="grid">${labels.map((s, i) => `<article>${s}${btn("bind" + i, bind === i ? "Press…" : key(i))}</article>`).join("")}</div>${btn("resetKeys", "Default bindings")}`,
    "Settings",
  );
}
const toggle = (name: string, text: string, v: boolean, disabled = false) =>
  `<label>${text}<input type="checkbox" id="${name}" ${v ? "checked" : ""} ${disabled?"disabled":""}></label>`;
function settings() {
  popup(
    "Settings",
    btn("Controls", "Controls") +
      `<fieldset><legend>Audio</legend><label>Effects<input id="volume" type="range" min="0" max="100" value="${pref.volume}"></label></fieldset>
<fieldset><legend>Graphics</legend>${toggle("pixels", "Crisp scaling", pref.pixels)}${btn("full", "Toggle fullscreen")}</fieldset>
<fieldset><legend>Gameplay</legend>${toggle("comboCounter", "Show combo counter", pref.comboCounter)}</fieldset>
<fieldset><legend>Accessibility</legend>${toggle("motion", "Reduced motion", pref.motion)}</fieldset>` +
      btn("schools", "Schools & Fighters") + btn("help", "How to Play"),
  );
}
const schoolOrder = [
  { id: "blade", fighters: [0, 2, 3] },
  { id: "wind", fighters: [5, 7, 4] },
  { id: "mountain", fighters: [6, 8, 1] },
] as const;
function exactEffect(kind: string, amount: number, strength: boolean) {
  const sign = strength ? "+" : "−", pct = Math.round(amount * 100);
  const text: Record<string, (n: number) => string> = {
    bladeTip: (n) => `${n}% tip damage and launch`, bladeHilt: (n) => `${n}% hilt damage and launch`,
    shieldstunInflicted: (n) => `${n}% shieldstun inflicted`, groundDash: (n) => `${n}% ground dash speed`,
    extraAirJump: () => "one extra aerial jump", noAirShield: () => "cannot shield in the air",
    airDrift: (n) => `${n}% horizontal air drift`, groundAcceleration: (n) => `${n}% ground acceleration`,
    directionalInfluence: (n) => `${n}% DI authority`, outgoingKnockback: (n) => `${n}% outgoing knockback`,
    shieldstunReceived: (n) => `${n}% ${strength ? "less" : "more"} shieldstun received`, jumpHeight: (n) => `${n}% jump height`,
    shieldDurability: (n) => `${n}% shield durability`,
    galeForce: () => `unlimited armored launching attacks · press Shield as the dash starts or just after`,
    fragileGuard: () => "20% less shield durability · 30% more shieldstun received",
  };
  return kind === "fragileGuard" ? text[kind](pct) : `${sign} ${text[kind]?.(pct) ?? kind}`;
}
function selectedFighterSummary(id: number, activeRules=matchRules) {
  if(id===karasuId){const m=fighterStats(id);return `<article class="fighterSummary masterSummary"><small>CHALLENGE THE MASTER · NONCOMPETITIVE</small><h2>KARASU</h2><p>Master of the Three Schools. All shared school passives and strengths, no individual weaknesses.</p><p>Blade ×${bladeMultiplier(id,1).toFixed(2)} · Tailwind · Immovable · ${m.jumps+1} total jumps · ${rules.galeForce.charges} Gale charges · ${m.shieldMax} shield · ${(m.di*100).toFixed(2)}% DI input weight.</p></article>`;}
  const f = fighterConfig[id], school = schools[f.school];
  const disabled=(kind:string)=>(kind==="shieldDurability"||kind==="shieldstunReceived")&&!activeRules.shield||(kind==="noAirShield")&&(!activeRules.shield||!activeRules.airShield)||(kind==="extraAirJump")&&!activeRules.aerialJumps;
  const note=[f.strength,f.weakness].filter(e=>disabled(e.kind)).map(e=>`${e.kind==="extraAirJump"?"Aerial jumps are disabled":e.kind.includes("shield")||e.kind==="noAirShield"||e.kind==="fragileGuard"?"Shielding is disabled by these rules":"This effect is disabled"}.`)[0];
  const passive=schoolPassives[f.school];
  const strength=f.strength.kind==="galeForce"?`Gale Force · ${exactEffect(f.strength.kind,f.strength.amount,true)}`:exactEffect(f.strength.kind,f.strength.amount,true);
  return `<section class="fighterDetail"><div class="schoolMark"><canvas width="24" height="24" data-school="${f.school}"></canvas><span>${school.name}</span></div><h2>${f.name.toUpperCase()} <small>${f.title}</small></h2><p class="schoolPassive" style="--school:${school.accent}"><b>${passive.name}</b> · ${passive.description}</p><p class="strength">${strength}</p><p class="weakness">${exactEffect(f.weakness.kind, f.weakness.amount, false)}</p>${note?`<small class="ruleCaveat">${note}</small>`:""}</section>`;
}
function schoolsGuide() {
  const columns = schoolOrder.map(({ id, fighters }) => {
    const school = schools[id];
    return `<section class="schoolColumn" style="--school:${school.accent}"><header><canvas width="32" height="32" data-school="${id}"></canvas><div><b>${school.name}</b><small>${school.theme}</small><small class="schoolPassive"><b>${schoolPassives[id].name}</b> · ${schoolPassives[id].description}</small></div></header>${fighters.map((fighterId) => {
      const f = fighterConfig[fighterId];
      return `<article class="schoolFighter"><canvas width="32" height="32" data-portrait="${fighterId}"></canvas><div><b>${f.name} · ${f.title}</b><small class="strength">${f.strength.kind==="galeForce"?"Gale Force · ":""}${exactEffect(f.strength.kind, f.strength.amount, true)}</small><small class="weakness">${exactEffect(f.weakness.kind, f.weakness.amount, false)}</small></div></article>`;
    }).join("")}</section>`;
  }).join("");
  const master=fighterStats(karasuId);
  popup("Schools & Fighters", `<p class="schoolBaseline">All nine share HP, sword, frame data, hurtboxes, and baseline movement. Each also carries one school passive, one strength, and one weakness.</p><div class="schoolGrid">${columns}</div><div class="bladeDiagram"><b>Blade contact</b><span>HILT · 0–35%</span><i></i><span>35–75% · MIDDLE</span><i></i><span>75–100% · TIP</span><small>Rei and Ren scale smoothly along the sword; the center of the blade stays neutral.</small></div><details class="schoolFrame"><summary>Exact passives and frame data</summary><p>${schoolPassives.blade.name}: +10% damage to the first unshielded hit of each combo; no extra launch or hitstun.</p><p>${schoolPassives.wind.detail}</p><p>${schoolPassives.mountain.detail}</p><p>Kaze · Gale Force: unlimited activations; startup ${rules.galeForce.startup}; active and armored ${rules.galeForce.activeFirst}–${rules.galeForce.activeLast}; ${rules.galeForce.damage} damage; ${rules.galeForce.hitstun} hitstun; ${rules.galeForce.whiffRecovery}f whiff recovery. On hit it refreshes his aerial dash. Fragile Guard is −20% maximum shield and +30% shieldstun received. On shield, defender and attacker shieldstun modifiers multiply.</p><hr><p><b>Karasu Tengu · Dojo Grandmaster.</b> Uniform ×${bladeMultiplier(karasuId,1).toFixed(2)} blade strength, First Blood, Tailwind, Immovable, ${master.jumps+1} total jumps, ${rules.galeForce.charges} Gale charges, ${Math.round(master.airDrift*100)}% air drift, ${Math.round(master.di*100)}% DI input weight, ${master.shieldMax} shield and ${Math.round((1-master.shieldstunReceived)*100)}% less shieldstun received. He inherits Kaede’s +20% shieldstun inflicted. The current Aki definition is +30% shield durability, not shield regeneration; the boss follows that live value.</p></details><div class="row">${btn("practiceSelected", "Train with " + roster[selected].name, "primary")}</div>`, "Settings");
  modal.querySelectorAll<HTMLCanvasElement>("canvas[data-school]").forEach((el) => {
    const id = el.dataset.school as keyof typeof schools;
    schoolEmblem(el.getContext("2d")!, id, schools[id].accent);
  });
  modal.querySelectorAll<HTMLCanvasElement>("canvas[data-portrait]").forEach((el) => portrait(el.getContext("2d")!, Number(el.dataset.portrait), pref.costume));
}
function guide() {
  popup(
    "How to Play",
    `<div class="guide"><p><b>Win the configured match.</b> Empty the other health bar or lead when time runs out. A tie goes to sudden death.</p>
<p><b>${key(0)} / ${key(1)}</b> Move and turn. Double tap to dash through, or choose a dash key in Controls. Hold the direction to run. Air drift keeps your facing.</p>
<p><b>${key(4)}</b> Release during the six-frame jump squat for a short hop, or hold through takeoff for height. Press again in air. Tap Down to drop through a platform or accelerate after the apex.</p>
<p><b>${key(5)}</b> Tap three times for a chain. Aim forward, up or down for different slashes. Attack while running for a lunge. In the air, use back for a reverse cut or no direction for a sweep.</p>
<p><b>Three schools.</b> Blade fighters gain 10% damage on the first unshielded hit of each combo. Wind gains 6% movement speed, acceleration, dashes, and turnaround. A Mountain block cuts pushback for both fighters by 90%.</p>
<p><b>Kaze · Gale Force.</b> Press Shield as a ground or air dash starts, or during its first seven frames, to activate it. Kaze has unlimited uses. Attack remains a normal sword input. Frames 3–12 are armored; a hit launches upward and refreshes his aerial dash. A blocked bash ends immediately and gives the defender about 5 frames. Fragile Guard has 20% less shield and receives 30% more shieldstun.</p>
<p><b>Karasu Tengu.</b> Complete every Tutorial lesson to unlock him as a CPU rival and Training dummy. He carries every school passive and fighter strength, with none of the individual weaknesses. The final Dojo trial opens after all 23 earlier clears. Challenge the Master is noncompetitive.</p>
<p><b>${key(6)}</b> Hold to guard on the ground or in the air; you keep falling while shielded. Release to recharge. Tap just before hitting a surface to recover faster.</p>
<p>Steer during impact freeze to bend your launch. DI now supplies 35% of the launch vector (Daigo 43.75%); avoid the first hit, and tech a wall or platform with a fresh Shield press.</p></div>`,
    "Settings",
  );
}
function rulesSummary(r: MatchRules) {
  if(r.preset==="challenge-master")return `Noncompetitive · one Karasu player versus one ordinary fighter · 100 HP · best of ${r.bestOf}`;
  if(r.preset==="standard")return `100 HP each · 90s · best of ${r.bestOf} · shield, air jumps and air dash on`;
  if(r.preset==="one-cut")return `1 HP each · first damage wins · best of ${r.bestOf} · shield and defensive tech on`;
  if(r.preset==="blitz")return `100 HP each · 30s · best of ${r.bestOf} · timeout goes to higher HP · shield and aerial movement on`;
  if(r.preset==="endurance")return `300 HP each · 180s · best of ${r.bestOf} · standard shield and aerial movement`;
  if(r.preset==="iron-duel")return `100 HP each · 90s · best of ${r.bestOf} · shield off · impact tech on`;
  if(r.preset==="mirror")return `100 HP each · 90s · best of ${r.bestOf} · shared fighter · costumes separate`;
  if(r.preset==="king-of-the-hill")return `100 HP each · center control · first to 30s uncontested · knockout resets health`;
  if(r.preset==="classic")return `100 HP each · 90s · best of ${r.bestOf} · no aerial jumps or air dash · aerial attacks and fastfall on`;
  if(r.preset==="random-duel")return `100 HP each · 90s · best of ${r.bestOf} · fighters, costumes and stage seeded per match`;
  const timer=r.timer?`${Math.floor(r.timer/60)}s`:"control objective";
  return `${r.hp[0]}/${r.hp[1]} HP · ${timer} · best of ${r.bestOf} · shield ${r.shield?"on":"off"} · air shield ${r.airShield?"on":"off"} · aerial jumps ${r.aerialJumps?"on":"off"} · air dash ${r.airDashing?"on":"off"} · damage ×${r.damage} · knockback ×${r.knockback} · random fighters ${r.randomFighters?"on":"off"} · random stage ${r.randomStage?"on":"off"}`;
}
function customRulesPanel(r:MatchRules,disabled=false){
  return `<div class="customRules"><label>P1 HP<input type="number" id="ruleHp0" min="1" max="999" value="${r.hp[0]}" ${disabled?"disabled":""}></label><label>P2 HP<input type="number" id="ruleHp1" min="1" max="999" value="${r.hp[1]}" ${disabled?"disabled":""}></label><label>Timer (seconds; 0 = none)<input type="number" id="ruleTimer" min="0" max="360" value="${Math.round(r.timer/60)}" ${disabled?"disabled":""}></label><label>Format<select id="ruleBestOf" ${disabled?"disabled":""}>${options(["Best of 1","Best of 3","Best of 5"],r.bestOf===1?0:r.bestOf===5?2:1)}</select></label>${toggle("ruleShield","Shielding",r.shield,disabled)}${toggle("ruleAirShield","Air shielding",r.airShield,disabled)}${toggle("ruleJumps","Aerial jumps",r.aerialJumps,disabled)}${toggle("ruleAirDash","Aerial dash",r.airDashing,disabled)}<label>Damage ×<input type="number" id="ruleDamage" min="0.25" max="3" step="0.05" value="${r.damage}" ${disabled?"disabled":""}></label><label>Knockback ×<input type="number" id="ruleKnockback" min="0.25" max="3" step="0.05" value="${r.knockback}" ${disabled?"disabled":""}></label>${toggle("ruleRandomFighters","Random fighters",r.randomFighters,disabled)}${toggle("ruleRandomStage","Random stage",r.randomStage,disabled)}${btn("standardRules","Reset to Standard")}</div>`;
}
function lobby() {
  close();
  $("tenguCoach")?.remove();
  game = null;
  ended = paused = false;
  stage.className = "select";
  bar.innerHTML = "";
  const n = net,
    other = n ? n.ids[1 - n.i] : enemy,
    show = n ? n.stage : arena;
  if(n?.ruleset)matchRules=n.ruleset;
  const ruleIds=Object.keys(rulesetNames) as RulesetId[];
  const activeRules=n?.ruleset??matchRules;
  const rulesPanel=`<section class="matchRules"><label>Ruleset<select id="ruleset" ${n?.i?"disabled":""}>${ruleIds.map((id,i)=>`<option value="${id}" ${activeRules.preset===id?"selected":""}>${rulesetNames[id]}</option>`).join("")}</select></label><small>${rulesSummary(activeRules)}</small>${activeRules.preset==="custom"?customRulesPanel(activeRules,n?.i===1):""}</section>`;
  ui.innerHTML = `<h1>Choose your fighter</h1>
 ${
   n
     ? `<div class="row"><strong>Room ${n.code}</strong><label>Match <select id="bestOf" ${n.i ? "disabled" : ""}>${options(["Best of 1", "Best of 3", "Best of 5"], n.bestOf===1?0:n.bestOf===5?2:1)}</select></label>${btn("copy", "Copy invite link")}</div><p>${n.status || n.names.map((name, i) => (name ? name + (i === n.i ? " (you)" : "") + " · " + (!n.connected[i] ? "Offline" : n.ready[i] ? "Ready" : "Choosing") : "Waiting for rival…")).join(" &nbsp; / &nbsp; ")}</p>`
     : `<div class="row"><label>${mode === "cpu" ? "Rival" : "Dummy"} <select id="enemy">${options(
         [...roster.map((r) => r.name), ...(karasuUnlocked() || mode === "training" || activeRules.preset==="challenge-master" ? ["Karasu Tengu · Master"] : [])],
         enemy,
       )}</select></label>${mode === "cpu" ? `<label>Match <select id="bestOf">${options(["Best of 1", "Best of 3", "Best of 5"], pref.bestOf===1?0:pref.bestOf===5?2:1)}</select></label><select aria-label="CPU difficulty" id="level">${options(levels, pref.level)}</select>` : ""}</div>`
 }
 ${rulesPanel}<div class="costumePick">V · Costume ${pref.costume + 1}/4</div><div class="schoolSelect">${schoolOrder.map(({ id, fighters }) => `<section class="schoolSelectColumn" style="--school:${schools[id].accent}"><header><canvas width="22" height="22" data-school="${id}"></canvas>${schools[id].name.replace("School of the ", "")}</header>${fighters.map((i) => {const r=roster[i];return btn("pick" + i, `<span class="selectPortrait"><canvas width="32" height="32" data-portrait="${i}"></canvas><canvas width="12" height="12" data-school="${r.school}"></canvas></span><em>${r.name}</em><small>${r.title}</small><b>${i === selected ? "YOU " : ""}${other === i && (!n || n.connected[1 - n.i]) ? "RIVAL" : ""}</b>`, selected === i ? "active" : "")}).join("")}</section>`).join("")}</div>${activeRules.preset==="challenge-master"?btn("pick9", "Karasu Tengu · Master (noncompetitive)", selected===karasuId?"active":""):""}${selectedFighterSummary(selected,activeRules)}
 <div class="maps">${stages.map((s, i) => btn("stage" + i, `<canvas width="240" height="135"></canvas>${s}`, i === show ? "active" : "")).join("")}</div>
 <div class="row">${btn("home", "Back")}${btn("start", n ? (n.ready[n.i] ? "Unready" : "Ready") : mode === "cpu" ? "Start match" : "Start training", "primary")}</div>`;
  ui.querySelectorAll<HTMLCanvasElement>("canvas[data-portrait]").forEach((el) => {
    portrait(el.getContext("2d")!, Number(el.dataset.portrait), pref.costume);
  });
  ui.querySelectorAll<HTMLCanvasElement>("canvas[data-school]").forEach((el) => { const id = el.dataset.school as keyof typeof schools; schoolEmblem(el.getContext("2d")!, id, schools[id].accent); });
  ui.querySelectorAll<HTMLCanvasElement>(".maps canvas").forEach((el, i) => {
    thumbnail(el.getContext("2d")!, i);
    if (n?.i) el.closest("button")!.disabled = true;
  });
}
function effects(g: Game, tick = g.tick) {
  captureEffects(g, tick);
  for (const e of g.events) playCue(e.type, pref.volume);
}
function room(code = "") {
  mode = "online";
  net = new Net(
    code,
    () => {
      if (!net) return;
      if (net.code && new URLSearchParams(location.search).get("room") !== net.code)
        history.replaceState(null, "", `/?room=${net.code}`);
      if (!net.game || (!game && net.game.phase === "over")) {
        if (
          !net.status &&
          !net.playing &&
          net.connected[net.i] &&
          net.ids[net.i] !== selected &&
          !net.ready[net.i]
        )
          net.select(selected, false, net.stage, net.bestOf, pref.costume);
        lobby();
      } else if (ended && net.game.phase === "over") {
        const b = bar.querySelector("button");
        if (b)
          b.textContent = net.ready[net.i]
            ? "Ready · Cancel"
            : net.ready[1 - net.i]
              ? "Accept rematch"
              : "Rematch";
      } else if (net.game.phase !== "over" && (!game || ended)) play();
    },
    effects,
  );
  lobby();
}
function play() {
  if(mode==="cpu"&&matchRules.preset==="challenge-master"&&(selected===karasuId)===(enemy===karasuId))return notice("Choose one Karasu and one ordinary fighter");
  resetEffects();
  close();
  paused = ended = false;
  stage.className = "play";
  ui.innerHTML = "";
  damage = combo = adv = 0;
  shieldDummy.reset();
  ai = enemy===karasuId ? grandmaster(++seed) : bot(pref.level, ++seed);
  game = net?.game || create(selected, enemy, mode === "training", arena, matchRules.bestOf, [pref.costume, (pref.costume + 1) % 4], undefined, matchRules);
  if (game.training) {
    game.infiniteGale = train.infiniteGale;
    if (game.p[0].id === 7) game.p[0].galeCharges = train.galeCharges;
  }
  bar.innerHTML =
    '<span id="info"></span><span>' +
    (game.training ? btn("tools", "Training tools") : "") +
    btn("menu", "Menu") +
    "</span>";
}
function tools() {
  popup(
    "Training",
    `<label>Dummy<select id="dummy">${options(["Still", "Shield + punish", "Repeat", "CPU"], train.dummy)}</select></label>
 <label>Attack<select id="attack">${options(["Chain", "Forward", "Up", "Low", "Neutral air", "Forward air", "Back air", "Up air", "Down air"], train.attack)}</select></label>
 <label>Interval<select id="interval">${[45, 65, 90, 120].map((v) => `<option ${v === train.interval ? "selected" : ""} value="${v}">${v} frames</option>`).join("")}</select></label>
 <label>Dummy DI<select id="di">${options(["none","inward","outward","up","down","up + inward","up + outward","down + inward","down + outward","random per combo","random per hit"],["none","inward","outward","up","down","upIn","upOut","downIn","downOut","randomCombo","randomHit"].indexOf(train.di))}</select></label>
 <div class="schoolPassive"><b>Kaze Gale · Unlimited</b> ${toggle("boxes", "Show geometry", train.boxes) + toggle("shield", "Player infinite shield", train.shield)}</div>
 <div class="row">${btn("reset", "Reset " + key(8)) + btn("heal", "Heal " + key(9)) + btn("pause", (paused ? "Unpause " : "Pause ") + key(10)) + btn("frame", "Step " + key(11))}</div>`,
  );
}
function menu() {
  popup(
    net
      ? "Online · fight continues"
      : mode === "tutorial"
        ? "Tutorial"
      : mode === "training"
        ? "Training"
        : "Paused",
    (mode === "training" ? btn("tools", "Training tools") : "") +
      (mode === "tutorial" ? btn("tutorialRestart", "Restart lesson") + btn("tutorialCourse", "Lesson list") : "") +
      btn("Settings", "Settings") +
      (net ? btn("connection", "Connection details") : "") +
      (!net ? btn("lobby", "Change fighters") : "") +
      btn("home", net ? "Leave room" : "Main menu"),
  );
}
async function accountView(tab = "online") {
  profile = await account();
  if (!profile)
    return popup(
      "Account",
      '<form id="auth"><input name="username" required placeholder="Username" autocomplete="username"><input name="password" type="password" required placeholder="Password" autocomplete="current-password"><button class="primary">Log in</button>' +
        btn("register", "Register") +
        "</form><small>Guest play is always available. Sign in to save statistics.</small>",
    );
  const s = tab === "cpu" ? profile.cpu : profile.online;
  const rate = (w: number, n: number) =>
    n ? Math.round(((w || 0) * 100) / n) + "%" : "—";
  popup(
    profile.username,
    `<div class="row">${btn("stats", "Online", tab === "online" ? "active" : "") + btn("local", "CPU", tab === "cpu" ? "active" : "")}</div><strong>${s.games || 0} game${s.games === 1 ? "" : "s"} · ${s.wins || 0} W / ${(s.games || 0) - (s.wins || 0)} L · ${rate(s.wins, s.games)}</strong>
<div class="grid">${Object.entries({
      best: "Best streak",
      dealt: "Damage out",
      received: "Damage in",
      sword: "Sword hits",
      sweet: "Sweet spots",
      combos: "Combos",
      blocks: "Blocks",
      breaks: "Guard breaks",
      techs: "Techs",
    })
      .map(([k, v]) => `<article>${v}<b>${s[k] || 0}</b></article>`)
      .join(
        "",
      )}</div><hr style="width:100%;border:1px solid #333"><div class="grid">${roster.map((r, i) => `<article>${r.name} ×${s["games" + i] || 0}<b>${rate(s["wins" + i], s["games" + i])}</b></article>`).join("")}</div>${btn("logout", "Log out")}`,
  );
}
async function auth(action: string) {
  await account(
    action,
    Object.fromEntries(new FormData($("auth") as HTMLFormElement)),
  );
  await accountView();
}
document.onsubmit = (e) => {
  e.preventDefault();
  if ((e.target as HTMLElement).id === "auth")
    auth("login").catch((err) => error(err));
  else join();
};
function join() {
  const code = ($("code") as HTMLInputElement).value.trim().toUpperCase();
  if (code) room(code);
}
function error(err: Error) {
  if (!modal.open) return notice(err.message);
  modal.querySelector("strong.error")?.remove();
  const s = document.createElement("strong");
  s.className = "error";
  s.textContent = err.message;
  modal.append(s);
}
async function action(a: string) {
  if (a.startsWith("dojoCategory-")) return dojoHub(a.slice(13) as DojoCategory);
  if (a.startsWith("dojoStart-")) return startDojo(a.slice(10));
  if (a.startsWith("course-")) {
    const category = a.slice(7) as TutorialCategory;
    tutorialHub(tutorialCategories.includes(category) ? category : "fundamentals");
    return;
  }
  if (a.startsWith("start-lesson-")) {
    startTutorial(a.slice(13));
    return;
  }
  if (a.startsWith("toggle-lesson-")) {
    const id = a.slice(14);
    pref.tutorialAdded = pref.tutorialAdded.includes(id)
      ? pref.tutorialAdded.filter((item) => item !== id)
      : [...pref.tutorialAdded, id];
    save();
    tutorialHub(tutorialView);
    return;
  }
  if (a.startsWith("stage")) {
    if (!net?.i) {
      arena = +a.slice(5);
      net?.select(selected, false, arena, net.bestOf, pref.costume);
      lobby();
    }
    return;
  }
  if (a.startsWith("pick")) {
    selected = +a.slice(4);
    net?.select(selected, false, net.stage, net.bestOf, pref.costume);
    lobby();
    return;
  }
  if (a.startsWith("bind")) {
    bind = +a.slice(4);
    controls();
    return;
  }
  switch (a) {
    case "standardRules":
      matchRules=presetRules("standard",(matchRules.seed+1)>>>0||1);pref.bestOf=3;save();
      if(net)net.select(selected,false,net.stage,3,pref.costume,matchRules);
      return lobby();
    case "online":
      if (staticHosted)
        return popup(
          "Private rooms unavailable",
          "<p>This hosted build runs as a static game. Private rooms need the Pace game server. CPU and Training are ready here.</p>",
        );
      return popup(
        "Private duel",
        btn("create", "Create room", "primary") +
          '<form class="row"><input id="code" placeholder="Room code" maxlength="8" required><button>Join</button></form>',
      );
    case "create":
      return room();
    case "copy": {
      const link = location.origin + "/?room=" + net!.code;
      try {
        await navigator.clipboard.writeText(link);
        notice("Link copied");
      } catch {
        popup("Invite link", `<input readonly value="${link}">`);
      }
      return;
    }
    case "training":
    case "cpu":
      mode = a;
      return lobby();
    case "tutorial":
      return tutorialHub("fundamentals");
    case "dojo":
      return dojoHub();
    case "dojoHub":
      return dojoHub(dojoCategory);
    case "dojoChooseFighter":
      return dojoHub(dojoCategory);
    case "confirmKarasu":
      return startDojo("grandmaster", true);
    case "dojoRetry":
      if (dojoChallenge) return startDojo(dojoChallenge.id, true);
      return dojoHub();
    case "dojoNext": {
      if (!dojoChallenge) return dojoHub();
      const list=dojoChallenges.filter(c=>c.category===dojoChallenge!.category), next=list[list.indexOf(dojoChallenge!)+1];
      return next?startDojo(next.id):dojoHub(dojoChallenge.category);
    }
    case "tutorialCourse":
      return tutorialHub(tutorialView);
    case "tutorialRestart":
      if (tutorialLesson) return startTutorial(tutorialLesson.id);
      return tutorialHub(tutorialView);
    case "tutorialDemo": {
      const frames=tutorialLesson&&tutorialDemos.get(tutorialLesson.id);
      if(!tutorialLesson||!frames)return notice("Complete the route once to save its real-engine demonstration.");
      const id=tutorialLesson.id;startTutorial(id);tutorialDemoFrames=frames.slice();tutorialDemoIndex=0;paused=false;return;
    }
    case "tutorialSlow":
      tutorialSlow=!tutorialSlow;
      {const button=bar.querySelector<HTMLButtonElement>('[data-action="tutorialSlow"]');if(button)button.textContent=tutorialSlow?"Slow Motion · On":"Slow Motion";}
      return;
    case "tutorialStepMode":
      tutorialStepMode=!tutorialStepMode;paused=tutorialStepMode;
      {const button=bar.querySelector<HTMLButtonElement>('[data-action="tutorialStepMode"]'),actions=bar.querySelector<HTMLElement>(".lessonHudActions"),step=bar.querySelector<HTMLButtonElement>('[data-action="tutorialStep"]');if(button)button.textContent=tutorialStepMode?"Step-by-Step · On":"Step-by-Step";if(tutorialStepMode&&!step)actions?.insertAdjacentHTML("beforeend",btn("tutorialStep","Advance 1 Frame"));else if(!tutorialStepMode)step?.remove();}
      return;
    case "tutorialStep":
      if(!tutorialStepMode)return;
      paused=false;tick();paused=true;return;
    case "tutorialFullSpeed":
      tutorialSlow=false;tutorialStepMode=false;paused=false;
      {const slow=bar.querySelector<HTMLButtonElement>('[data-action="tutorialSlow"]'),stepButton=bar.querySelector<HTMLButtonElement>('[data-action="tutorialStepMode"]');if(slow)slow.textContent="Slow Motion";if(stepButton)stepButton.textContent="Step-by-Step";}
      return;
    case "tutorialNext":
      return nextTutorial();
    case "start":
      if (net) {
        if (net.status) return notice(net.status);
        if(net.ruleset.preset==="challenge-master"){
          const ids=net.ids.slice();ids[net.i]=selected;
          if(Number(ids[0]===karasuId)+Number(ids[1]===karasuId)!==1)return notice("Choose exactly one Karasu and one standard fighter");
        }
        return net.select(selected, !net.ready[net.i], net.stage, net.bestOf, pref.costume);
      }
      return play();
    case "home":
      return home();
    case "lobby":
      net?.select(selected, false, net.stage, net.bestOf, pref.costume);
      return lobby();
    case "Controls":
      return controls();
    case "help":
      return guide();
    case "Settings":
      return settings();
    case "schools":
      return schoolsGuide();
    case "practiceSelected":
      if (net) return notice("Close the room before entering Training.");
      mode = "training";
      arena = 16;
      close();
      return lobby();
    case "resetKeys":
      pref.keys = defaults.slice();
      save();
      bind = -1;
      return controls();
    case "toggleDashMode":
      pref.dashMode = pref.dashMode === "key" ? "tap" : "key";
      save();
      return controls();
    case "Account":
    case "stats":
      if (accountUnavailable)
        return popup(
          "Accounts unavailable",
          "<p>Sign-in and saved match statistics need the Pace game server. CPU and Training play locally in this hosted build.</p>",
        );
      return accountView();
    case "local":
      if (accountUnavailable)
        return popup(
          "Accounts unavailable",
          "<p>Saved CPU statistics need the Pace game server. CPU and Training play locally in this hosted build.</p>",
        );
      return accountView("cpu");
    case "register":
      return auth(a);
    case "logout":
      await account(a);
      profile = null;
      return close();
    case "full":
      return document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen();
    case "close":
      return close();
    case "menu":
      return menu();
    case "connection": {
      const report = await net?.connectionReport();
      popup("Connection details", '<pre id="connectionReport"></pre>');
      const details = document.getElementById("connectionReport");
      if (details) details.textContent = report?.join("\n") || "No active room";
      return;
    }
    case "tools":
      return tools();
    case "reset":
      return play();
    case "heal":
      game!.p.forEach((f) => (f.hp = 100));
      game!.p[0].stats.dealt = 0;
      damage = combo = adv = 0;
      break;
    case "pause":
      paused = !paused;
      break;
    case "frame":
      paused = true;
      tick();
      break;
  }
  if (modal.open) tools();
}
document.onclick = (e) => {
  const el = (e.target as HTMLElement).closest("button");
  if (el?.dataset.action) action(el.dataset.action).catch(error);
};
document.onchange = (e) => {
  const el = e.target as HTMLInputElement,
    k = el.id,
    v = el.type === "checkbox" ? el.checked : +el.value;
  if(k==="ruleset"){
    matchRules=presetRules(el.value as RulesetId,(matchRules.seed+1)>>>0||1);matchRules.bestOf=pref.bestOf;
    net?.select(selected,false,net.stage,matchRules.bestOf,pref.costume,matchRules);lobby();
  } else if(k.startsWith("rule")) {
    const r={...matchRules,preset:"custom" as const,hp:[...matchRules.hp] as [number,number]};
    if(k==="ruleHp0")r.hp[0]=+v;else if(k==="ruleHp1")r.hp[1]=+v;else if(k==="ruleTimer")r.timer=+v*60;else if(k==="ruleBestOf")r.bestOf=+v===0?1:+v===2?5:3;else if(k==="ruleShield")r.shield=!!v;else if(k==="ruleAirShield")r.airShield=!!v;else if(k==="ruleJumps")r.aerialJumps=!!v;else if(k==="ruleAirDash")r.airDashing=!!v;else if(k==="ruleDamage")r.damage=+v;else if(k==="ruleKnockback")r.knockback=+v;else if(k==="ruleRandomFighters")r.randomFighters=!!v;else if(k==="ruleRandomStage")r.randomStage=!!v;
    matchRules=r;pref.bestOf=r.bestOf;save();net?.select(selected,false,net.stage,r.bestOf,pref.costume,r);lobby();
  } else if (k === "dojoFighter") {
    selected=+v; dojoHub(dojoCategory);
  } else if (k === "enemy") {
    enemy = +v;
    lobby();
  } else if (k === "bestOf") {
    pref.bestOf = +v===0?1:+v===2?5:3;
    matchRules={...matchRules,bestOf:pref.bestOf};
    save();
    net?.select(selected, false, net.stage, pref.bestOf, pref.costume,matchRules);
  } else if (k === "di") {
    train.di = (["none","inward","outward","up","down","upIn","upOut","downIn","downOut","randomCombo","randomHit"] as const)[Number(v)] ?? "none";
  } else if (k === "galeCharges") {
    train.galeCharges = Math.max(0, Math.min(5, Number(v) || 0));
    if (game?.training && game.p[0].id === 7) game.p[0].galeCharges = train.galeCharges;
  } else if (k in train) {
    Object.assign(train, { [k]: v });
    if (k === "infiniteGale" && game?.training) game.infiniteGale = !!v;
    if (k === "dummy") shieldDummy.reset();
  }
  else if (
    k === "volume" ||
    k === "pixels" ||
    k === "motion" ||
    k === "comboCounter" ||
    k === "level"
  ) {
    Object.assign(pref, { [k]: v });
    if (k === "volume") playCue("hit", pref.volume);
    scaling();
    save();
  }
};
function scaling() {
  $("arena").style.imageRendering = pref.pixels ? "pixelated" : "auto";
}
scaling();
function index(code: string) {
  return pref.keys.indexOf(physicalCode(code));
}
function mask(code: string) {
  return inputMask(code, pref.keys);
}
window.addEventListener("pointerdown", unlock);
window.onkeydown = (e) => {
  unlock();
  if (!game && mode && !modal.open && !e.repeat && e.code === "KeyV") {
    e.preventDefault();
    pref.costume = (pref.costume + 1) % 4;
    save();
    lobby();
    net?.select(selected, false, net.stage, net.bestOf, pref.costume);
    return;
  }
  if (bind !== -1) {
    e.preventDefault();
    if (e.repeat || !e.code || e.code === "Unidentified") return;
    const assigned = physicalCode(e.code);
    const conflicts = pref.keys
      .map((code, i) => (i !== bind && physicalCode(code) === assigned ? i : -1))
      .filter((i) => i >= 0);
    const canShareJump = conflicts.every(
      (i) => (bind === 2 && i === 4) || (bind === 4 && i === 2),
    );
    if (!canShareJump)
      for (const i of conflicts) pref.keys[i] = pref.keys[bind];
    pref.keys[bind] = assigned;
    bind = -1;
    save();
    controls();
    return;
  }
  const i = index(e.code);
  if (i === 7 && !e.repeat && !(e.target instanceof HTMLInputElement)) {
    e.preventDefault();
    if (modal.open) close();
    else if (game && !ended) menu();
    else if (mode) home();
    return;
  }
  if (i === 8 && !e.repeat && !(e.target instanceof HTMLInputElement) && game && !modal.open && (mode === "training" || mode === "dojo")) {
    e.preventDefault();
    clear();
    void action(mode === "dojo" ? "dojoRetry" : "reset");
    return;
  }
  if (
    !game ||
    ended ||
    modal.open ||
    i < 0 ||
    e.altKey ||
    e.metaKey ||
    e.ctrlKey
  )
    return;
  e.preventDefault();
  if (e.repeat) return;
  if (i >= 9 && i < 13 && game.training && mode === "training") {
    void action(["heal", "pause", "frame", "tools"][i - 9]);
    return;
  }
  down.add(e.code);
  press |= mask(e.code);
};
window.onkeyup = (e) => {
  down.delete(e.code);
};
window.onblur = () => {
  clear();
  if (game && !net && !ended && !modal.open) menu();
  if (net && game && !ended) net.tick(0);
};
function repeat(g: Game) {
  const n = g.tick % train.interval,
    a = train.attack,
    toward = g.p[1].face > 0 ? K.right : K.left;
  if (a === 0) return [0, 9, 18].includes(n) ? K.attack : 0;
  if (a < 4) return n === 0 ? K.attack | [0, toward, K.up, K.down][a] : 0;
  if (n < 5) return K.jump;
  if (n === 10) return K.attack | [0, toward, 3 - toward, K.up, K.down][a - 4];
  return 0;
}
function comboText(g: Game) {
  if (g.p[1].combo) return `P1 · ${g.p[1].combo} HIT${g.p[1].combo === 1 ? "" : "S"}`;
  if (g.p[0].combo) return `P2 · ${g.p[0].combo} HIT${g.p[0].combo === 1 ? "" : "S"}`;
  return "";
}
function matchReport(g: Game, names: string[]) {
  const safe = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" })[c]!);
  const n = [safe(names[0] || "Player 1"), safe(names[1] || "Player 2")];
  return `<section class="matchSummary"><small>PACE · MATCH REPORT · BEST OF ${g.bestOf}</small><h2>${g.winner === (net?.i ?? 0) ? "Victory" : "Defeat"} · ${g.wins.join(" – ")}</h2><div class="matchTotals"><span>Neutral starts<b>${g.report.neutral[0]} – ${g.report.neutral[1]}</b></span><span>Best combo<b>${g.report.bestCombo[0]} / ${g.report.bestCombo[1]}</b></span></div><div class="roundReports">${g.report.rounds.map((r, i) => `<article><b>GAME ${i + 1}</b><span>${n[0]} <strong>${r.health[0]} HP</strong></span><span>${n[1]} <strong>${r.health[1]} HP</strong></span><small>${r.winner < 0 ? "Replay" : "Winner: " + n[r.winner]} · Neutral ${r.neutral.join("–")} · Best combo ${r.bestCombo.join("/")} · Damage ${r.damage.join("–")}</small></article>`).join("")}</div><div class="row">${btn("start", "Rematch", "primary") + btn("lobby", "Change fighters") + btn("home", "Main menu")}</div></section>`;
}
function tick() {
  if (!game) return;
  let input = press;
  press = 0;
  down.forEach((k) => (input |= mask(k)));
  if (pref.dashMode === "key") input |= K.dashKeyOnly;
  if(mode==="tutorial"&&tutorialDemoFrames){
    input=tutorialDemoFrames[tutorialDemoIndex++]??0;
    if(tutorialDemoIndex>=tutorialDemoFrames.length)tutorialDemoFrames=null;
  } else if(mode==="tutorial"&&tutorialRun&&!tutorialRun.completed) tutorialRecording.push(input);
  if (net) {
    net.tick(input);
    game = net.game;
    return;
  }
  const g = game;
  g.infiniteShield = g.training && train.shield;
  g.infiniteGale = g.training && train.infiniteGale;
  g.p[1].infiniteGuard = g.training && mode === "training" && train.dummy === 1;
  let other = mode === "dojo"
    ? dojoOpponent(g)
    : mode === "tutorial"
    ? tutorialRun?.lesson.dummyInput === "shield"
      ? K.shield
      : tutorialRun?.lesson.dummyInput === "jab" && g.tick % 42 >= 12 && g.tick % 42 < 24
        ? K.attack
        : tutorialRun?.lesson.dummyInput === "mixup" && !tutorialRun.completed
          ? tutorialOpponentInput(g.tick, true)
          : 0
    : !g.training || train.dummy === 3
      ? ai(g, 1)
      : train.dummy === 2
        ? repeat(g)
        : train.dummy === 1
          ? shieldDummy.input(g, train.attack)
          : 0;
  if(mode==="tutorial"&&tutorialRun?.lesson.dummyDI&&g.p[1].state==="hit"&&g.stop>0)other|=tutorialDI(g,tutorialRun.lesson.dummyDI);
  if(mode==="training"&&train.di!=="none"&&g.p[1].state==="hit"&&g.stop>0)other|=tutorialDI(g,train.di);
  const dojoOpponentBefore = mode === "dojo" ? { state:g.p[1].state, t:g.p[1].t, move:g.p[1].move } : undefined;
  step(g, input, other);
  effects(g);
  if (mode === "dojo" && dojoRun && dojoChallenge) {
    const wasDone = dojoRun.done;
    const wasFailed = dojoRun.failed;
    observeDojo(g, dojoChallenge, dojoRun, input, dojoOpponentBefore);
    if (!wasDone && dojoRun.done) completeDojo();
    if (!wasFailed && dojoRun.failed) failDojo();
    const status = $("dojoStatus");
    if (status && !dojoRun.done && dojoChallenge.metric!=="grandmaster") status.textContent = `${Math.min(dojoRun.count, dojoChallenge.target)} / ${dojoChallenge.target}`;
  }
  if (mode === "tutorial" && tutorialRun) {
    const wasComplete = tutorialRun.completed;
    updateTutorial(g, input, tutorialRun);
    if(!wasComplete&&tutorialRun.completed){tutorialDemos.set(tutorialRun.lesson.id,tutorialRecording.slice());const demo=bar.querySelector<HTMLButtonElement>('[data-action="tutorialDemo"]');if(demo)demo.textContent="Watch Demonstration";}
    const status = $("lessonStatus");
    if (status) status.textContent = tutorialStatus(tutorialRun);
    const speech = $("lessonSpeech");
    const cue = tutorialCue(tutorialRun);
    if (speech && speech.textContent !== cue) speech.textContent = cue;
    const face = $("tenguCoach")?.querySelector(".tenguFace");
    face?.classList.toggle("speaking", !pref.motion && !tutorialRun.completed);
    face?.classList.toggle("still", pref.motion || tutorialRun.completed);
    if (!wasComplete && tutorialRun.completed) {
      if (!pref.tutorialDone.includes(tutorialRun.lesson.id)) {
        pref.tutorialDone = [...pref.tutorialDone, tutorialRun.lesson.id];
        save();
      }
      const list = courseLessons(tutorialView);
      const button = bar.querySelector<HTMLButtonElement>('[data-action="tutorialNext"]')!;
      button.disabled = false;
      button.textContent = list.indexOf(tutorialRun.lesson) < list.length - 1 ? "Next lesson" : "Course complete";
    }
  }
  if (g.training && mode === "training") {
    const [a, b] = g.p;
    if (g.events.some((e) => ["hit", "sweet", "block"].includes(e.type))) {
      adv = (b.guard || b.left) - (a.guard || a.left);
      if (a.stats.dealt > damage) combo = b.combo;
      damage = a.stats.dealt;
    }
  }
}
let last = performance.now(),
  acc = 0;
function draw(t: number) {
  acc += Math.min(125, t - last)/(mode==="tutorial"&&tutorialSlow?2:1);
  last = t;
  while (acc >= 1000 / 60) {
    if (!ended && (!modal.open || net) && !paused) tick();
    acc -= 1000 / 60;
  }
  if (!mode) {
    preview.tick = Math.floor(t * 0.06);
    preview.p.forEach((f) => (f.t = preview.tick));
    scene(ctx, preview, t, [], pref.motion, false, true);
  } else if (game) {
    const g = game;
    scene(
      ctx,
      g,
      t,
      net?.names || [
        profile?.username || "You",
        g.training ? (g.p[1].id===karasuId?"Karasu · Master":"Dummy") : g.p[1].id===karasuId?"KARASU · GRANDMASTER":"CPU · " + levels[pref.level],
      ],
      pref.motion,
      g.training && train.boxes,
      false,
    );
    if (ended) {
      requestAnimationFrame(draw);
      return;
    }
    if (mode === "dojo" && dojoChallenge && dojoRun && g.phase === "over" && g.winner === 0 && !dojoRun.done && ["streakWin", "mountain"].includes(dojoChallenge.metric)) {
      const progress=dojoRun.count, hp=g.p[0].hp;
      enemy=dojoChallenge.metric==="streakWin"?progress%roster.length:(enemy+1)%roster.length;
      const next=create(selected,enemy,false,arena,pref.bestOf,[pref.costume,0]);
      next.phase="fight"; next.wait=0; next.wins=[1,1];
      if(dojoChallenge.metric==="mountain") next.p[0].hp=hp;
      game=next;
      const fresh=newDojoRun(next); fresh.count=progress; fresh.best=progress; dojoRun=fresh;
      requestAnimationFrame(draw);
      return;
    }
    const connection = net
      ? net.status ||
        (!net.linkConnected || (!net.connected.every(Boolean) && !net.directConnected)
          ? net.connected.every(Boolean) && g.tick === 0 ? "Connecting players…" : "Waiting for reconnect…"
          : `P${net.i + 1} · ${net.relaying ? "Relay · " : ""}${net.ping} ms · ${net.ping > 150 ? "Poor" : net.ping > 85 ? "Fair" : "Good"}${net.rollbackFrames ? ` · RB ${net.rollbackFrames}f` : ""}`)
      : "";
    const comboReadout = !g.training && pref.comboCounter ? comboText(g) : "";
    const info =
      mode === "tutorial" && tutorialRun
        ? tutorialStatus(tutorialRun)
        : g.training
          ? `${paused ? "Paused · " : ""}${damage} dmg · ${combo} hits · ${adv >= 0 ? "+" : ""}${adv}f`
          : [connection, comboReadout].filter(Boolean).join(" · ");
    const infoElement = document.getElementById("info");
    if (infoElement) {
      infoElement.classList.toggle("comboReadout", !!comboReadout);
      if (infoElement.textContent !== info) infoElement.textContent = info;
    }
    if (g.phase === "over" && !ended) {
      ended = true;
      if (mode === "dojo" && dojoChallenge && dojoRun) {
        if(dojoChallenge.metric==="grandmaster"){
          finishGrandmaster(g.wins[0]>=2);
          requestAnimationFrame(draw);
          return;
        }
        const won = g.winner === 0;
        if (won && (dojoChallenge.metric === "streakWin" || dojoChallenge.metric === "mountain") && dojoRun.count < dojoChallenge.target) {
          const previous = g.p[0];
          const opponent = dojoChallenge.metric === "streakWin" ? dojoRun.count : (g.p[1].id + 1) % roster.length;
          const next = create(selected, opponent, false, arena, 1, [pref.costume, (dojoRun.count + 1) % 4]);
          next.phase = "fight"; next.wait = 0;
          next.p[0].hp = dojoChallenge.metric === "mountain" ? previous.hp : next.p[0].hp;
          next.p[0].stats = structuredClone(previous.stats);
          game = next;
          dojoRun.prevHits = next.p[0].stats.sword;
          dojoRun.prevDamage = next.p[0].stats.received;
          dojoRun.prevBlocks = next.p[0].stats.blocks;
          dojoRun.prevTechs = next.p[0].stats.techs;
          dojoRun.prevBreaks = next.p[1].stats.breaks;
          bar.innerHTML = `<section class="lessonHud"><div class="lessonHudCopy"><small>DOJO · ${dojoChallenge.category}</small><h2>${dojoChallenge.name}</h2><strong id="dojoStatus">${dojoRun.count} / ${dojoChallenge.target}</strong><small>${dojoChallenge.metric === "streakWin" ? `Opponent ${dojoRun.count + 1} of ${dojoChallenge.target} · HP restored` : `Opponent ${dojoRun.count + 1} of ${dojoChallenge.target} · ${previous.hp} HP carried`}</small></div><div class="lessonHudActions">${btn("dojoRetry","Retry")}${btn("dojoHub","Challenges")}</div></section>${btn("menu","Menu")}`;
          ended = false;
          requestAnimationFrame(draw);
          return;
        }
        if (!won) { dojoRun.failed = true; }
        const save = pref.dojoMedals[dojoChallenge.id];
        bar.innerHTML = `<section class="matchSummary dojoResult"><small>PACE · DOJO · ${dojoChallenge.category}</small><h2>${won ? (save ? "Challenge complete" : "Challenge clear") : "Try again"}</h2><p>${dojoChallenge.name} · ${dojoChallenge.objective}</p><p>${won ? "Medal: " + ["","Bronze","Silver","Gold"][save?.medal ?? 0] + (save?.mastery ? " · Mastery mark" : "") : "No medal earned"}</p><div class="row">${btn("dojoRetry","Retry","primary")}${btn("dojoChooseFighter","Change fighter")}${btn("dojoNext","Next challenge")}${btn("dojoHub","Dojo")}</div></section>`;
        close();
        requestAnimationFrame(draw);
        return;
      }
      const won = g.winner === (net?.i || 0);
      if (profile && !net && g.ruleset.preset==="standard")
        account("cpu", { id: selected, won, stats: g.p[0].stats }).catch(error);
      bar.innerHTML = matchReport(g, net?.names || [profile?.username || "You", g.p[1].id===karasuId?"Karasu · Grandmaster":"CPU"]);
      close();
    }
  }
  requestAnimationFrame(draw);
}
let invite = new URLSearchParams(location.search).get("room");
if (!invite) {
  try {
    const saved = JSON.parse(sessionStorage.getItem("pace-room") || "null");
    if (typeof saved?.code === "string") invite = saved.code;
  } catch {}
}
home();
if (!accountUnavailable)
  account()
    .then((p) => (profile = p))
    .catch(() => {});
if (invite && /^[a-z0-9]{4,8}$/i.test(invite)) room(invite.toUpperCase());
requestAnimationFrame(draw);
