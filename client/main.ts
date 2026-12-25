import "./style.css";
import { create, step, roster } from "../shared/sim";
import type { Game } from "../shared/api";
import { bot } from "../shared/cpu";
import { scene, portrait, captureEffects, resetEffects } from "./art";
import { Net, account, type Profile } from "./net";
const $ = (id: string) => document.getElementById(id)!;
const ctx = ($("arena") as HTMLCanvasElement).getContext("2d")!,
  ui = $("ui"),
  bar = $("bar"),
  stage = $("stage"),
  modal = document.querySelector("dialog")!;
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
const options = (items: string[], i: number) =>
  items
    .map(
      (s, j) =>
        `<option value="${j}" ${i === j ? "selected" : ""}>${s}</option>`,
    )
    .join("");
const defaults =
  "KeyA KeyD KeyW KeyS KeyN KeyM Comma Period Digit1 Digit2 Digit3 Digit4 Digit5 Space Escape KeyR KeyH KeyP KeyF KeyT".split(
    " ",
  );
const labels =
  "Left Right Sprint Shield Sword Spear Hook Bow Slot1 Slot2 Slot3 Slot4 Slot5 Use Menu Reset Heal Pause Frame Tools".split(
    " ",
  );
function readSettings() {
  try {
    const stored = JSON.parse(localStorage.pace || "{}");
    if (
      !Array.isArray(stored.keys) ||
      stored.keys.length !== defaults.length ||
      stored.keys.some(
        (code: unknown) =>
          typeof code !== "string" || !/^[A-Za-z0-9]+$/.test(code),
      )
    )
      return {};
    return {
      keys: stored.keys as string[],
      motion: !!stored.motion,
      hot: !!stored.hot,
      level: [0, 1, 2, 3].includes(stored.level) ? Number(stored.level) : 1,
    };
  } catch {
    return {};
  }
}
const pref = {
  keys: defaults.slice(),
  motion: matchMedia("(prefers-reduced-motion: reduce)").matches,
  hot: true,
  level: 1,
  ...readSettings(),
};
function save() {
  try {
    localStorage.pace = JSON.stringify(pref);
  } catch {
    notice("Settings will last until reload");
  }
}
const key = (n: number) =>
  String(pref.keys[n])
    .replace(/^(Digit|Key)/, "")
    .replace("Comma", ",")
    .replace("Period", ".")
    .replace("Escape", "Esc");
let profile: Profile | null = null,
  net: Net | null = null,
  selected = 0,
  enemy = 2,
  mode = "",
  game: Game | null = null,
  ai = bot(),
  paused = false,
  bind = -1,
  slot = 0,
  press = 0,
  seed = 1,
  ended = false;
const preview = create(0, 4);
preview.p[0].x = 172;
preview.p[1].x = 308;
const train = {
  dummy: 0,
  attack: 0,
  interval: 55,
  boxes: false,
  arrows: false,
  shield: false,
};
let chainHits = 0,
  damage = 0,
  combo = 0,
  adv = 0,
  toastTimer = 0;
function notice(s: string) {
  $("toast").textContent = s;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => ($("toast").textContent = ""), 2400);
}
const down = new Set<number>();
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
function popup(title: string, s: string) {
  clear();
  modal.innerHTML = `<h2>${title}</h2><div class="stack">${s}${btn("close", game ? "Resume" : "Back", "plain")}</div>`;
  if (!modal.open) modal.showModal();
}
modal.oncancel = (e) => {
  e.preventDefault();
  close();
};
function home() {
  close();
  net?.close();
  net = null;
  game = null;
  mode = "";
  paused = false;
  stage.className = "";
  bar.innerHTML = "";
  history.replaceState(null, "", "/");
  ui.innerHTML =
    "<nav>" +
    ["Play Online", "Play CPU", "Training"]
      .map((s, i) =>
        btn(["online", "cpu", "training"][i], icon(i) + s, i ? "" : "primary"),
      )
      .join("") +
    "</nav><footer>" +
    ["Controls", "Settings", "Account"]
      .map((s, i) => btn(s, icon(i + 3) + s))
      .join("") +
    '</footer><small class="mobile">Play on desktop with a keyboard.</small>';
}
function controls() {
  popup(
    "Controls",
    `<div class="grid">${labels.map((s, i) => `<article>${s}${btn("bind" + i, bind === i ? "Press…" : key(i))}</article>`).join("")}</div>
<small>Click a key to change it. Double tap left or right to dash through. Tap sword up to three times on hit. Hold bow to charge, shield to cancel. Hook catches arrows and beats shields. Press any attack again to win a clash. Tap shield just before wall impact to tech.</small>
<small>Slots select equipment in order from sword to shield. Scroll to cycle, then use. Reset, Heal, Pause, Frame and Tools are training shortcuts.</small>${btn("resetKeys", "Default bindings")}`,
  );
}
const toggle = (name: string, text: string, v: boolean) =>
  `<label>${text}<input type="checkbox" id="${name}" ${v ? "checked" : ""}></label>`;
function settings() {
  popup(
    "Settings",
    toggle("motion", "Reduced motion", pref.motion) +
      toggle("hot", "Hotbar & mouse wheel", pref.hot) +
      btn("full", "Toggle fullscreen") +
      btn("Controls", "Controls"),
  );
}
const desc = [
  "Adapt to any distance with balanced stats.",
  "Chase whiffs and dash out of danger.",
  "Hold ground with the widest guard.",
  "Trade mobility for heavy punishes.",
  "Rush in hard. Your guard breaks quickly.",
  "Stay mobile and wear down impatient rivals.",
];
const levels = ["Easy", "Normal", "Hard", "Expert"];
function lobby() {
  close();
  game = null;
  ended = false;
  paused = false;
  stage.className = "select";
  bar.innerHTML = "";
  const r = roster[selected],
    names = roster.map((r) => r.name);
  const n = net;
  ui.innerHTML = `<h1>Choose your fighter</h1>
${n ? `<div class="row"><strong>Room ${n.code}</strong>${btn("copy", "Copy invite link")}</div><p>${n.status || n.names.map((name, i) => (name ? name + (i === n.i ? " (you)" : "") + " · " + (!n.connected[i] ? "Offline" : n.ready[i] ? "Ready" : "Choosing") : "Waiting for rival…")).join(" &nbsp; / &nbsp; ")}</p>` : `<div class="row"><label>${mode === "cpu" ? "Rival" : "Dummy"} <select id="enemy">${options(names, enemy)}</select></label>${mode === "cpu" ? `<select aria-label="Difficulty" id="level">${options(levels, pref.level)}</select>` : ""}</div>`}
<div class="cards">${names.map((s, i) => btn("pick" + i, `<canvas width="32" height="32"></canvas>${s}<small>${i === selected ? "YOU " : ""}${(n ? n.connected[1 - n.i] && n.ids[1 - n.i] === i : i === enemy) ? "RIVAL" : ""}</small>`, i === selected ? "active" : "")).join("")}</div>
${desc[selected]}<div class="stats">${[
    ["Speed", r.speed],
    ["Shield", r.shield],
    ["Power", r.power],
  ]
    .map(
      ([s, v]) =>
        `<label>${s}<meter max="125" value="${v}"></meter>${v}%</label>`,
    )
    .join("")}</div>
<div class="row">${btn("home", "Back")}${btn("start", n ? (n.ready[n.i] ? "Unready" : "Ready") : mode === "cpu" ? "Start match" : "Start training", "primary")}</div>`;
  ui.querySelectorAll("canvas").forEach((el, i) =>
    portrait(el.getContext("2d")!, i, false),
  );
}
function room(code = "") {
  mode = "online";
  net = new Net(
    code,
    () => {
      if (!net) return;
      if (!net.game || (!game && net.game.phase === "over")) {
        if (
          !net.status &&
          net.connected[net.i] &&
          net.ids[net.i] !== selected &&
          !net.ready[net.i]
        )
          net.select(selected, false);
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
    captureEffects,
  );
  lobby();
}
function play() {
  resetEffects();
  close();
  paused = ended = false;
  stage.className = "play";
  ui.innerHTML = "";
  chainHits = damage = combo = adv = slot = 0;
  ai = bot(pref.level, 5, ++seed);
  game = net?.game || create(selected, enemy, mode === "training");
  bar.innerHTML =
    '<span id="info"></span><span id="gear"></span><span>' +
    (game.training ? btn("tools", "Tools · " + key(19)) : "") +
    btn("menu", "Menu · " + key(14)) +
    "</span>";
}
function tools() {
  popup(
    "Training",
    `<label>Dummy<select id="dummy">${options(["Still", "Shield", "Repeat", "CPU"], train.dummy)}</select></label>
<label>Attack<select id="attack">${options(["Sword", "Spear", "Hook", "Bow"], train.attack)}</select></label>
<label>Repeat every<select id="interval">${[32, 55, 90, 120].map((v) => `<option ${v === train.interval ? "selected" : ""} value="${v}">${v} frames</option>`).join("")}</select></label>
${toggle("boxes", "Hitboxes", train.boxes) + toggle("arrows", "Infinite arrows", train.arrows) + toggle("shield", "Infinite shield", train.shield)}
<div class="row">${btn("reset", "Reset " + key(15)) + btn("heal", "Heal " + key(16)) + btn("pause", (paused ? "Unpause " : "Pause ") + key(17)) + btn("frame", "Step " + key(18))}</div>`,
  );
}
function menu() {
  popup(
    net
      ? "Online · fight continues"
      : mode === "training"
        ? "Training"
        : "Paused",
    (mode === "training" ? btn("tools", "Training tools") : "") +
      btn("Controls", "Controls") +
      btn("Settings", "Settings") +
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
      spear: "Spear hits",
      hook: "Hooks",
      fired: "Arrows fired",
      landed: "Landed",
      caught: "Caught",
      blocks: "Blocks",
      breaks: "Guard breaks",
      clanks: "Clanks won",
      techs: "Wall techs",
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
  if (a.startsWith("pick")) {
    selected = +a.slice(4);
    net?.select(selected, false);
    lobby();
    return;
  }
  if (a.startsWith("bind")) {
    bind = +a.slice(4);
    controls();
    return;
  }
  switch (a) {
    case "online":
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
    case "start":
      if (net) {
        if (net.status) return notice(net.status);
        return net.select(selected, !net.ready[net.i]);
      }
      return play();
    case "home":
      return home();
    case "lobby":
      net?.select(selected, false);
      return lobby();
    case "Controls":
      return controls();
    case "Settings":
      return settings();
    case "resetKeys":
      pref.keys = defaults.slice();
      save();
      bind = -1;
      return controls();
    case "Account":
    case "stats":
      return accountView();
    case "local":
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
    case "tools":
      return tools();
    case "reset":
      return play();
    case "heal":
      game!.p.forEach((f) => (f.hp = 100));
      game!.p[0].stats.dealt = 0;
      chainHits = damage = combo = adv = 0;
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
  if (k === "enemy") {
    enemy = +v;
    lobby();
  } else if (k in train) Object.assign(train, { [k]: v });
  else if (k === "hot" || k === "motion" || k === "level") {
    Object.assign(pref, { [k]: v });
    save();
  }
};
const gear = ["Sword", "Spear", "Hook", "Bow", "Shield"],
  masks = [16, 32, 64, 128, 8];
function mask(i: number) {
  return i >= 0 && i < 8 ? 1 << i : i === 13 && pref.hot ? masks[slot] : 0;
}
window.onkeydown = (e) => {
  if (bind !== -1) {
    e.preventDefault();
    if (e.repeat || !e.code || e.code === "Unidentified") return;
    const old = pref.keys.indexOf(e.code);
    if (old !== -1) pref.keys[old] = pref.keys[bind];
    pref.keys[bind] = e.code;
    bind = -1;
    save();
    controls();
    return;
  }
  const i = pref.keys.indexOf(e.code);
  if (i === 14 && !e.repeat && !(e.target instanceof HTMLInputElement)) {
    e.preventDefault();
    if (modal.open) close();
    else if (game && !ended) menu();
    else if (mode) home();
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
  if (i >= 15 && game.training) {
    void action(["reset", "heal", "pause", "frame", "tools"][i - 15]);
    return;
  }
  if (i >= 8 && i < 13 && pref.hot) slot = i - 8;
  down.add(i);
  press |= mask(i);
};
window.onkeyup = (e) => {
  down.delete(pref.keys.indexOf(e.code));
};
window.addEventListener(
  "wheel",
  (e) => {
    if (game && !ended && pref.hot && !modal.open) {
      e.preventDefault();
      slot = (slot + 5 + Math.sign(e.deltaY)) % 5;
    }
  },
  { passive: false },
);
window.onblur = () => {
  clear();
  if (game && !net && !ended && !modal.open) menu();
  if (net && game && !ended) net.tick(0);
};
function tick() {
  if (!game) return;
  let input = press;
  press = 0;
  down.forEach((i) => (input |= mask(i)));
  if (net) {
    net.tick(input);
    game = net.game;
    return;
  }
  const g = game;
  let other = 0;
  if (g.training) {
    g.infiniteShield = train.shield;
    g.infiniteArrows = train.arrows;
    if (train.dummy === 1) other = 8;
    if (
      train.dummy === 2 &&
      g.tick % train.interval <
        (train.attack === 3 ? Math.min(60, train.interval - 7) : 1)
    )
      other = masks[train.attack];
  }
  if (!g.training || train.dummy === 3) other = ai(g, 1);
  step(g, input, other);
  captureEffects(g);
  if (g.training) {
    const [a, b] = g.p;
    if (g.events.some((e) => ["hit", "block", "throw"].includes(e.type))) {
      adv = (b.guard ? b.guard + 2 : b.left) - (a.guard ? a.guard + 2 : a.left);
      if (a.stats.dealt > damage) combo = ++chainHits;
      damage = a.stats.dealt;
    } else if (b.state !== "hit" && b.state !== "tech") chainHits = 0;
  }
}
let last = performance.now(),
  acc = 0,
  gearKey = "";
function draw(t: number) {
  acc += Math.min(125, t - last);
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
        g.training ? "Dummy" : "CPU · " + levels[pref.level],
      ],
      pref.motion,
      g.training && train.boxes,
      false,
    );
    if (ended) {
      requestAnimationFrame(draw);
      return;
    }
    const info = net
      ? net.status ||
        (!net.connected.every(Boolean)
          ? "Waiting for reconnect…"
          : `P${net.i + 1} · ${net.ping} ms · ${net.ping > 150 ? "Poor" : net.ping > 85 ? "Fair" : "Good"}`)
      : g.training
        ? `${paused ? "Paused · " : ""}${damage} dmg · ${combo} hits · ${adv >= 0 ? "+" : ""}${adv}f`
        : "First to two";
    if ($("info").textContent !== info) $("info").textContent = info;
    const currentGear = [slot, pref.hot, ...pref.keys.slice(8, 13)].join();
    if (currentGear !== gearKey || (!$("gear").textContent && pref.hot)) {
      gearKey = currentGear;
      const text = pref.hot
        ? gear
            .map(
              (s, i) =>
                `<${i === slot ? "b" : "span"}>${key(i + 8)} ${s}</${i === slot ? "b" : "span"}>`,
            )
            .join(" ")
        : "";
      $("gear").innerHTML = text;
    }
    if (g.phase === "over" && !ended) {
      ended = true;
      const won = g.winner === (net?.i || 0);
      if (profile && !net)
        account("cpu", { id: selected, won, stats: g.p[0].stats }).catch(error);
      bar.innerHTML = `<strong>${won ? "Victory" : "Defeat"} · ${g.wins.join(" – ")}</strong><div class="row">${btn("start", "Rematch", "primary") + btn("lobby", "Change fighters") + btn("home", "Main menu")}</div>`;
      close();
    }
  }
  requestAnimationFrame(draw);
}
const invite = new URLSearchParams(location.search).get("room");
home();
account()
  .then((p) => (profile = p))
  .catch(() => {});
if (invite && /^[a-z0-9]{4,8}$/i.test(invite)) room(invite.toUpperCase());
requestAnimationFrame(draw);
