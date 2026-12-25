import { K, type Fighter, type Game } from "./api";
export const roster = [
  { name: "Ash", speed: 100, shield: 100, power: 100 },
  { name: "Finch", speed: 120, shield: 85, power: 90 },
  { name: "Rook", speed: 90, shield: 125, power: 95 },
  { name: "Bram", speed: 85, shield: 95, power: 120 },
  { name: "Vesper", speed: 110, shield: 75, power: 110 },
  { name: "Moss", speed: 110, shield: 110, power: 85 },
];
export const rules = {
  walk: 1.55,
  sprint: 2.35,
  dash: 4.8,
  duration: 10,
  recovery: 7,
  tap: 12,
  buffer: 6,
  body: 12,
  min: 40,
  max: 440,
  tech: 7,
  wallStun: 6,
  techStun: 3,
  shield: {
    raise: 2,
    release: 3,
    drain: 0.4,
    delay: 10,
    regen: 2.5,
    penalty: 420,
    slow: 0.65,
    extent: 12,
  },
  bow: {
    min: 8,
    max: 60,
    low: 7,
    high: 21,
    slow: 4,
    fast: 8.5,
    stun: 12,
    stop: 3,
    push: 16,
    recovery: 5,
    cancel: 1,
  },
  clank: 28,
  finish: 14,
  recoil: 10,
  catch: 8,
  thirdLag: 7,
  intro: 120,
  end: 100,
  timer: 5400,
};
export const moves: Record<
  string,
  {
    startup: number;
    active: number;
    recovery: number;
    damage: number[];
    stun: number;
    stop: number;
    range: number;
    push: number[];
    cost: number;
    adv: number;
    cancel: number;
    finish: number;
    launch: number;
  }
> = {
  sword: {
    startup: 5,
    active: 3,
    recovery: 13,
    damage: [9, 7, 10],
    stun: 14,
    stop: 3,
    range: 30,
    push: [5, 7, 40],
    cost: 17,
    adv: 8,
    cancel: 5,
    finish: 12,
    launch: 32,
  },
  spear: {
    startup: 11,
    active: 4,
    recovery: 21,
    damage: [12],
    stun: 17,
    stop: 4,
    range: 58,
    push: [26],
    cost: 22,
    adv: 0,
    cancel: 10,
    finish: 14,
    launch: 44,
  },
  hook: {
    startup: 9,
    active: 4,
    recovery: 26,
    damage: [9],
    stun: 20,
    stop: 4,
    range: 44,
    push: [44],
    cost: 0,
    adv: 0,
    cancel: 19,
    finish: 10,
    launch: 52,
  },
};
const R = rules,
  S = R.shield,
  B = R.bow;
const clamp = (x: number) =>
  Math.max(R.min, Math.min(R.max, Math.round(x * 100) / 100));
const stats = () => ({
  dealt: 0,
  received: 0,
  sword: 0,
  spear: 0,
  hook: 0,
  fired: 0,
  landed: 0,
  caught: 0,
  blocks: 0,
  breaks: 0,
  clanks: 0,
  techs: 0,
  combos: 0,
  corner: 0,
  swordUses: 0,
  spearUses: 0,
  hookUses: 0,
  swordDamage: 0,
  spearDamage: 0,
  hookDamage: 0,
  bowDamage: 0,
});
function fighter(id: number, x: number, face: number): Fighter {
  const maxShield = roster[id].shield;
  return {
    id,
    x,
    face,
    hp: 100,
    shield: maxShield,
    maxShield,
    extent: (S.extent * maxShield) / 100,
    broken: 0,
    ammo: 3,
    state: "idle",
    t: 0,
    left: 0,
    combo: 0,
    charge: 0,
    stats: stats(),
    connected: false,
    chain: false,
    weapon: "",
    range: 0,
    prev: 0,
    edge: 0,
    keys: 0,
    lastL: -999,
    lastR: -999,
    tech: -999,
    buffer: 0,
    ttl: 0,
    regen: 0,
    v: 0,
    locked: false,
    guard: 0,
    loose: false,
  };
}
export function create(a: number, b: number, training = false): Game {
  return {
    tick: 0,
    phase: training ? "fight" : "intro",
    timer: R.timer,
    wait: training ? 0 : R.intro,
    wins: [0, 0],
    winner: -1,
    p: [fighter(a, 159, 1), fighter(b, 321, -1)],
    arrows: [],
    events: [],
    training,
    stop: 0,
  };
}
function set(f: Fighter, state: string, left = 0) {
  f.state = state;
  f.t = 0;
  f.left = left;
  f.range = 0;
  f.v = 0;
  f.locked = false;
  f.guard = 0;
  if (state !== "bow") f.charge = 0;
}
function emit(g: Game, i: number, type: string, x = g.p[i].x) {
  g.events.push({ i, type, x });
}
function drain(g: Game, i: number, cost: number) {
  const f = g.p[i];
  f.shield = Math.max(0, Math.round((f.shield - cost) * 10) / 10);
  if (g.training && g.infiniteShield) f.shield = f.maxShield;
  f.regen = S.delay;
  if (f.shield <= 0) {
    f.broken = S.penalty;
    f.stats.breaks++;
    set(f, "idle");
    emit(g, i, "break");
  }
}
const free = (f: Fighter) => ["idle", "walk", "sprint"].includes(f.state);
function act(g: Game, i: number) {
  const f = g.p[i],
    speed = (roster[f.id].speed / 100) * (f.broken ? S.slow : 1);
  const dir = +!!(f.keys & K.right) - +!!(f.keys & K.left);
  let dash = 0;
  for (const [key, last, d] of [
    [K.left, "lastL", -1],
    [K.right, "lastR", 1],
  ] as const) {
    if (f.edge & key) {
      if (g.tick - f[last] <= R.tap && dir === d) dash = d;
      f[last] = g.tick;
    }
  }
  if (!f.left) {
    if (f.state === "dash") set(f, "recover", R.recovery);
    else if (f.state === "raise") set(f, "shield");
    else if (!free(f) && f.state !== "shield" && f.state !== "bow")
      set(f, "idle");
  }
  if (f.state === "shield") {
    if (f.guard > 0) {
      if (--f.guard === 0 && !(f.keys & K.shield)) set(f, "release", S.release);
    } else if (!(f.keys & K.shield)) set(f, "release", S.release);
    if (f.state === "shield") drain(g, i, S.drain);
  }
  if (f.state === "bow") {
    f.charge = Math.min(B.max, f.charge + 1);
    if (!(f.keys & K.bow)) f.loose = true;
    if (f.keys & K.shield) {
      set(f, "release", S.release);
      f.buffer = 0;
    } else if (f.loose && f.charge >= B.min) {
      const ratio = (f.charge - B.min) / (B.max - B.min);
      g.arrows.push({
        x: f.x,
        v:
          f.face * (B.slow + Math.round((B.fast - B.slow) * ratio * 100) / 100),
        owner: i,
        damage: Math.round(B.low + (B.high - B.low) * ratio),
      });
      f.ammo--;
      f.stats.fired++;
      set(f, "fire", B.recovery);
      emit(g, i, "fire");
    }
  }
  const m = moves[f.state];
  const input = f.buffer;
  const combo =
    f.state === "sword" && f.connected && f.combo < 3 && input === K.sword;
  const cancel =
    !f.chain &&
    !f.locked &&
    (m
      ? f.t >= m.startup + m.active + m.cancel && f.combo !== 3
      : f.state === "fire" && f.t >= B.cancel);
  const ready = free(f);
  const guard = !!(f.keys & K.shield) && !f.broken;
  if (ready) {
    f.chain = false;
    f.combo = 0;
    f.connected = false;
    f.weapon = "";
  }
  if (ready && dash) {
    set(f, "dash", R.duration);
    f.v = (dash * R.dash * roster[f.id].speed) / 100;
    f[dash > 0 ? "lastR" : "lastL"] = -999;
    emit(g, i, "dash");
  } else if ((ready || cancel) && guard) {
    f.buffer = 0;
    set(f, "raise", S.raise);
  } else if (input && (ready || cancel || combo)) {
    const w =
      input === 16
        ? "sword"
        : input === 32
          ? "spear"
          : input === 64
            ? "hook"
            : "bow";
    if ((w !== f.weapon || ready || combo) && (w !== "bow" || f.ammo)) {
      f.buffer = 0;
      f.weapon = w;
      f.connected = false;
      if (!combo && !ready) f.chain = true;
      f.combo = w === "sword" ? (combo ? f.combo + 1 : 1) : 0;
      if (w === "bow") {
        set(f, w);
        f.charge = 1;
        f.loose = false;
      } else {
        const data = moves[w];
        f.stats[w + "Uses"]++;
        set(
          f,
          w,
          data.startup +
            data.active +
            data.recovery +
            (f.combo === 3 ? R.thirdLag : 0),
        );
      }
    }
  }
  if (free(f)) {
    const next = dir ? (f.keys & K.sprint ? "sprint" : "walk") : "idle";
    if (next !== f.state) set(f, next);
    f.x = clamp(f.x + dir * speed * (next === "sprint" ? R.sprint : R.walk));
  } else if (f.state === "sword" && !f.locked)
    f.x = clamp(f.x + dir * speed * R.walk);
  else if (f.v) {
    f.x = clamp(f.x + f.v);
    if (f.state === "hit" && (f.x === R.min || f.x === R.max)) {
      f.v = 0;
      if (!f.broken && g.tick - f.tech < R.tech) {
        f.stats.techs++;
        set(f, "tech", R.techStun);
        emit(g, i, "tech");
        f.tech = -999;
      } else {
        f.left += R.wallStun;
        emit(g, i, "wall");
      }
    }
  }
  f.t++;
  if (f.left) f.left--;
  const data = moves[f.state];
  f.range =
    data &&
    !f.locked &&
    !f.connected &&
    f.t > data.startup &&
    f.t <= data.startup + data.active
      ? data.range
      : 0;
  if (f.ttl && !--f.ttl) f.buffer = 0;
}
function separate(a: Fighter, b: Fighter) {
  if (a.x > b.x) {
    separate(b, a);
    return;
  }
  if (b.x - a.x < R.body) {
    a.x = Math.min(R.max - R.body, clamp((a.x + b.x - R.body) / 2));
    b.x = clamp(a.x + R.body);
  }
}
function damage(
  g: Game,
  i: number,
  w: string,
  base: number,
  stun: number,
  stop: number,
  push: number,
) {
  const f = g.p[i],
    o = g.p[1 - i];
  const dmg = Math.min(o.hp, Math.round((base * roster[f.id].power) / 100));
  f.stats[w === "bow" ? "landed" : w]++;
  f.stats[w + "Damage"] += dmg;
  f.stats.dealt += dmg;
  o.stats.received += dmg;
  if (o.x <= R.min + 25 || o.x >= R.max - 25) f.stats.corner += dmg;
  o.hp -= dmg;
  set(o, "hit", stun);
  o.v = push / stun;
  g.stop = Math.max(g.stop, stop);
  emit(g, i, w === "hook" ? "throw" : "hit", o.x);
}
function clank(g: Game) {
  const [a, b] = g.p;
  const x = !!(a.edge & 240),
    y = !!(b.edge & 240);
  for (const f of g.p) {
    f.t++;
    f.left--;
    f.buffer = 0;
  }
  if (x !== y) {
    const i = x ? 0 : 1,
      f = g.p[i],
      m = moves[f.weapon];
    f.stats.clanks++;
    f.x = clamp(f.x + f.face * Math.min(Math.abs(a.x - b.x) - R.body, m.range));
    set(f, "finish", R.finish);
    emit(g, i, "finish");
    damage(g, i, f.weapon, m.finish, m.stun + 5, m.stop + 2, m.launch * f.face);
  } else if (x || !a.left) {
    for (const f of g.p) {
      set(f, "recover", R.recoil);
      f.v = -f.face * 1.6;
    }
  }
}
function resolve(g: Game, old: number[]) {
  const [a, b] = g.p,
    d = Math.abs(a.x - b.x);
  // Resolve swept projectiles first. Each arrow targets only its opponent.
  g.arrows = g.arrows.filter((r) => {
    const j = 1 - r.owner,
      o = g.p[j],
      dir = Math.sign(r.v);
    const before = (old[j] - r.x) * dir;
    r.x += r.v;
    const after = (o.x - r.x) * dir;
    if (
      before >= 0 &&
      after <= o.range &&
      o.state === "hook" &&
      o.range &&
      o.face === -dir
    ) {
      o.ammo++;
      o.stats.caught++;
      set(o, "catch", R.catch);
      emit(g, j, "catch");
      return false;
    }
    if (Math.min(before, after) <= 0 && Math.max(before, after) >= 0) {
      damage(g, r.owner, "bow", r.damage, B.stun, B.stop, B.push * dir);
      return false;
    }
    return r.x >= R.min && r.x <= R.max;
  });
  if (a.range && b.range && d <= a.range + b.range) {
    if (a.state === b.state) {
      for (const f of g.p) {
        set(f, "clank", R.clank);
        f.buffer = 0;
      }
      emit(g, 0, "clank", (a.x + b.x) / 2);
      return;
    }
    for (const f of g.p)
      if (f.state === "hook") {
        f.range = 0;
        f.connected = true;
      }
  }
  // Snapshot contacts before applying either hit for simultaneous KOs.
  const contacts = g.p.map((f, i) => {
    const o = g.p[1 - i],
      w = f.state,
      m = moves[w];
    const block = o.state === "shield" && w !== "hook";
    if (!f.range || d > f.range + (block ? o.extent : 0)) return null;
    return { i, w, m, block, n: Math.max(0, f.combo - 1), dir: f.face };
  });
  for (const c of contacts) {
    if (!c) continue;
    const { i, w, m, block, n, dir } = c,
      f = g.p[i],
      o = g.p[1 - i];
    f.connected = true;
    f.range = 0;
    if (block) {
      f.locked = true;
      f.connected = false;
      f.range = 0;
      o.stats.blocks++;
      o.guard = f.left - m.adv - S.release + 1;
      drain(g, 1 - i, m.cost);
      emit(g, 1 - i, "block");
      g.stop = m.stop;
    } else {
      if (n === 2) {
        emit(g, i, "combo");
        f.stats.combos++;
      }
      damage(
        g,
        i,
        w,
        m.damage[n],
        m.stun,
        m.stop + (n === 2 ? 2 : 0),
        m.push[n] * dir,
      );
    }
  }
}
export function step(g: Game, a: number, b: number) {
  g.events = [];
  if (g.phase === "over") return;
  g.tick++;
  if (g.phase !== "fight") {
    if (--g.wait <= 0) {
      if (g.phase === "intro") g.phase = "fight";
      else if (g.wins.includes(2)) g.phase = "over";
      else {
        const next = create(g.p[0].id, g.p[1].id);
        next.p.forEach((f, i) => (f.stats = g.p[i].stats));
        Object.assign(g, next, { tick: g.tick, wins: g.wins });
      }
    }
    return;
  }
  const old: number[] = [],
    hp: number[] = [];
  for (let i = 0; i < 2; i++) {
    const f = g.p[i],
      key = i ? b : a;
    old.push(f.x);
    hp.push(f.hp);
    f.keys = key;
    f.edge = key & ~f.prev;
    f.prev = key;
    if (f.edge & 240) {
      f.buffer = f.edge & 240 & -(f.edge & 240);
      f.ttl = R.buffer;
    }
    if (f.edge & K.shield && !f.broken) f.tech = g.tick;
  }
  if (g.stop) {
    g.stop--;
    return;
  }
  for (const f of g.p) {
    if (g.training && g.infiniteArrows) f.ammo = 3;
    if (f.broken) {
      if (!--f.broken) f.shield = f.maxShield;
    } else if (f.regen) f.regen--;
    else if (f.state !== "shield" && f.state !== "raise")
      f.shield = Math.min(f.maxShield, f.shield + S.regen);
  }
  if (g.p[0].state === "clank") clank(g);
  else {
    act(g, 0);
    act(g, 1);
    const [u, v] = g.p;
    if (u.state !== "dash" && v.state !== "dash") separate(u, v);
    u.face = u.x < v.x ? 1 : -1;
    v.face = -u.face;
    resolve(g, old);
  }
  const [u, v] = g.p;
  if (g.training) {
    for (const f of g.p) if (!f.hp) f.hp = 100;
    return;
  }
  const sudden = !g.timer;
  if (g.timer) g.timer--;
  if (
    !u.hp ||
    !v.hp ||
    (!g.timer && u.hp !== v.hp) ||
    (sudden && hp[0] !== u.hp && hp[1] !== v.hp)
  ) {
    g.winner = u.hp === v.hp ? -1 : u.hp > v.hp ? 0 : 1;
    if (g.winner !== -1) g.wins[g.winner]++;
    g.phase = "end";
    g.wait = R.end;
    g.arrows = [];
    g.stop = 0;
    g.p.forEach((f, i) => set(f, g.winner === i ? "victory" : "ko"));
  }
}
