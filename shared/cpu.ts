import { K, type Game } from "./api";
import { hasGaleForce, roster, rules, fighterStats } from "./sim";
const { jump, attack, shield, up, down, left, right, dash: dashKey } = K;
// Plans are short strings of legal held inputs. Opponent information comes
// exclusively from delayed observations taken before either side acts.
export function bot(level = 1, seed = 873, delay = [19, 13, 9, 6][level]) {
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const skill = [0.38, 0.63, 0.81, 0.94][level];
  function see(g: Game, i: number) {
    const o = g.p[1 - i];
    return {
      x: o.x,
      y: o.y,
      vx: o.vx,
      vy: o.vy,
      state: o.state,
      t: o.t,
      platform: o.platform,
      combo: o.combo,
      shield: o.shield,
      left: o.left,
      hp: o.hp,
    };
  }
  const history: ReturnType<typeof see>[] = [];
  const plan: number[] = [];
  let lastJump = -90,
    lastShield = -30,
    guardHabit = 0,
    pressure = 0,
    prev = "";
  const hold = (mask: number, n: number) => {
    for (let k = 0; k < n; k++) plan.push(mask);
  };
  function dash(dir: number) {
    hold(0, 1);
    hold(dir, 1);
    hold(0, 1);
    hold(dir, 6);
  }
  return (g: Game, i: number): number => {
    if (g.phase !== "fight") {
      plan.length = history.length = 0;
      lastJump = -90;
      return 0;
    }
    history.push(see(g, i));
    if (history.length <= delay) return 0;
    const o = history.shift()!,
      f = g.p[i],
      air = f.platform < 0;
    const aim = o.x + Math.max(-14, Math.min(14, o.vx * delay * skill));
    const dx = aim - f.x,
      d = Math.abs(dx),
      dy = f.y - o.y;
    const toward = dx > 0 ? right : left,
      away = 3 - toward,
      forward = f.face > 0 ? right : left;
    const edge = (f.x < 68 && away === left) || (f.x > 412 && away === right);
    // Ren aims inside the blade while steering. Keep the full attack range.
    const spacing = roster[f.id]?.blade === "Hilt" ? 19 : roster[f.id]?.reach ?? 34,
      blocking = o.state === "shield",
      strike = o.state === "attack";
    guardHabit = 0.975 * guardHabit + 0.025 * Number(blocking);
    pressure = 0.97 * pressure + 0.03 * Number(strike);
    const fresh = o.state !== prev;
    prev = o.state;
    if (f.state === "hit") {
      plan.length = 0;
      const tech =
        edge ||
        (f.vy > 2 &&
          g.platforms.some(
            (p) =>
              f.x >= p.x && f.x <= p.x + p.w && p.y > f.y && p.y - f.y < 26,
          ));
      return (
        (edge ? toward : away) |
        (dy < 0 ? up : down) |
        (tech && random() < skill * 0.35 ? shield : 0)
      );
    }
    if (g.stop) return 0;
    if (
      f.state === "attack" &&
      f.connected &&
      ["jab", "second"].includes(f.move) &&
      f.t >= 6 &&
      random() < skill
    )
      return f.prev & attack ? 0 : attack;
    if (
      fresh &&
      strike &&
      !air &&
      d < 42 &&
      Math.abs(dy) < 32 &&
      g.tick - lastShield > 24 &&
      f.shield > 24 &&
      random() < skill * 0.65
    ) {
      lastShield = g.tick;
      plan.length = 0;
      hold(shield, 8);
      hold(0, 3);
      hold(attack, 1);
    }
    if (plan.length) return plan.shift()!;
    const pause = Math.floor(2 + random() * delay * 0.55);
    const precise = random() < skill;
    const punish =
      (strike && o.left < delay + 12) ||
      ["land", "release", "hit"].includes(o.state);
    const chasing = o.combo > 0 || punish;
    const peel = !edge && d < spacing - 5 && o.combo === 0;
    const drift = peel ? away : d > spacing ? toward : 0;
    const jumpAt = (full: boolean) => {
      lastJump = g.tick;
      hold(jump | toward, full ? 5 : 1);
      hold(toward, 4);
    };
    // Guard an expected approach. A reaction to the active blade alone is too late.
    if (
      !air &&
      !chasing &&
      f.shield > 32 &&
      Math.abs(dy) < 29 &&
      d < 55 &&
      d > 21 &&
      g.tick - lastShield > 47 &&
      precise &&
      random() < 0.16 + pressure * 0.34
    ) {
      lastShield = g.tick;
      hold(shield, 13);
      hold(0, 4);
      hold(attack | (d > 30 ? toward : 0), 1);
    } else if (!precise && random() < 0.6)
      hold(edge ? toward : random() < 0.5 ? 0 : away, pause + 3);
    else if (air) {
      const landing = g.platforms.some(
        (p) =>
          f.vy >= 0 &&
          p.x <= f.x &&
          f.x <= p.x + p.w &&
          p.y >= f.y &&
          p.y - f.y < 22,
      );
      if (
      hasGaleForce(f.id) && f.airDashAvailable && g.ruleset.airDashing &&
        !blocking && d >= 18 && d <= 40 && Math.abs(dy) < 27 &&
        (punish && precise || random() < 0.12 * skill)
      ) {
        hold(0, 1); hold(toward | dashKey | shield, 1); hold(0, 1);
      } else if (d < 42 && dy < -45 && f.vy < -1.3) {
        hold(f.vx * dx > 0 ? away : toward, 3);
      } else if (d < 29 && dy > 22 && dy < 60) hold(up | attack, 1);
      else if (
        Math.abs(dx - f.vx * 12) < 18 &&
        dy < -48 &&
        dy > -89 &&
        f.vy >= -1.3 &&
        f.vy < 1.6
      ) {
        hold(down | attack, 1);
        hold(0, 12);
      } else if (d < 43 && Math.abs(dy) < 31) {
        hold(attack | (d < 16 && random() < 0.62 ? 0 : toward), 1);
        hold(precise && !edge && strike ? away : drift, 5);
      } else if (dy > 46 && f.jumps > 0 && f.vy > -1 && g.tick - lastJump > 12)
        jumpAt(true);
      else if (dy < -20 && f.vy >= 0 && !f.fast && !landing && precise) {
        hold(down | drift, 1);
        hold(drift, 3);
      } else hold(drift, pause);
    } else if (f.platform > 0 && dy < -28) {
      hold(down, 1);
      hold(toward, 5);
    } else if (
      hasGaleForce(f.id) && d >= 18 && d <= 40 && Math.abs(dy) < 27 &&
      !blocking && (punish && precise || random() < 0.12 * skill)
    ) {
      // Use Gale for a punish or a measured opening.
      hold(toward | dashKey | shield, 1); hold(0, 1);
    } else if (dy > 22 && d < 35 && dy < 58) hold(up | attack, 1);
    else if (dy > 42 && g.tick - lastJump > 22 && d < 112) jumpAt(true);
    else if (d < 44 && Math.abs(dy) < 30) {
      if (
        d < 27 &&
        precise &&
        !chasing &&
        g.tick - lastJump > 60 &&
        random() < 0.16
      )
        jumpAt(true);
      else if (edge && d < 22 && random() < 0.27) dash(toward);
      else if (peel && precise && !chasing && roster[f.id]?.blade === "Tip" && random() < 0.43) {
        hold(away, 4);
        hold(toward | attack, 1);
      } else if (!chasing && !edge && pressure > 0.35 && random() < 0.18)
        dash(away);
      else if (
        (blocking || guardHabit > 0.36) &&
        o.shield > 40 &&
        random() < 0.27 &&
        g.tick - lastJump > 35
      )
        jumpAt(false);
      else if (d < 27 && forward === toward && random() < 0.65) {
        hold(attack | (random() < 0.24 ? down : 0), 1);
        hold(0, 3);
      } else {
        hold(toward | attack | (dy > 14 ? up : 0), 1);
        hold(0, pause);
      }
    } else if (
      d < 86 &&
      d > 48 &&
      g.tick - lastJump > 45 &&
      random() < (chasing ? 0.03 : 0.17)
    )
      jumpAt(false);
    else if (
      d > 72 &&
      precise &&
      f.state !== "run" &&
      f.state !== "dash" &&
      random() < 0.5
    )
      dash(toward);
    else if (
      d < 66 &&
      precise &&
      !edge &&
      f.hp > o.hp &&
      g.timer < 720 &&
      random() < 0.25
    )
      dash(away);
    else hold(toward, pause);
    return plan.shift() || 0;
  };
}

// Grandmaster uses Expert's legal policy as its foundation, then adjusts its
// spacing and punish choices from a short delayed record of player habits.
// Only already-applied inputs enter this queue; it never sees future keys.
export function grandmaster(seed = 20261228) {
  const expert = bot(3, seed, 12);
  let rng = seed >>> 0, tick = 0;
  const random = () => (rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0) / 4294967296;
  const past: { range: number; height: number; mask: number; x: number; y: number; vx: number; vy: number; state: string; t: number; move: string; face: number; shield: boolean; left: number; combo: number }[] = [];
  const dashReach = rules.dash * fighterStats(9).groundDash * rules.duration;
  // Separate guard rolls from movement RNG so a new attack cannot change
  // a planned read by changing how many movement decisions were made.
  let guardSeed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  const guardRoll = () => (guardSeed = (Math.imul(guardSeed, 1664525) + 1013904223) >>> 0) / 4294967296;
  let guardFrom = 0, guardUntil = 0, nextRead = 0, retreatUntil = 0, counter = false;
  let leftApproaches = 0, rightApproaches = 0, shielding = 0, strikes = 0, samples = 0, lastApproach = 0, lastFeint = -60;
  return (g: Game, i: number): number => {
    if (i !== 1 || g.p[1].id !== 9) return expert(g, i);
    const human = g.p[0], master = g.p[1];
    past.push({ range: Math.abs(human.x - master.x), height: Math.abs(human.y - master.y), mask: human.prev, x: human.x, y: human.y, vx: human.vx, vy: human.vy, state: human.state, t: human.t, move: human.move, face: human.face, shield: human.state === "shield", left: human.left, combo: human.combo });
    if (past.length > 16) {
      const old = past.shift()!;
      samples++;
      if (old.mask & left) leftApproaches++;
      if (old.mask & right) rightApproaches++;
      shielding += Number(old.shield);
      strikes += Number(old.state === "attack");
    }
    tick++;
    const base = expert(g, i) & ~shield;
    if (g.phase !== "fight") {
      guardFrom = guardUntil = nextRead = retreatUntil = 0;
      counter = false;
      past.length = 0;
      return 0;
    }
    // Pick an opening gambit before either fighter moves. Later reads use
    // only old spacing and long-term habits, never a dash or attack cue.
    if (tick >= nextRead) {
      const opening = past.length === 1;
      const sample = past[0];
      const { range, height } = sample;
      const pressure = samples ? strikes / samples : 0;
      const chance = opening ? .5 : Math.min(.72, .24 + pressure);
      nextRead = tick + 16;
      if (height < 56 && range < (opening ? 190 : 126) &&
          (!opening || range > 65) && guardRoll() < chance) {
        guardFrom = tick + (opening ? 10 : 6);
        guardUntil = guardFrom + (opening ? 21 : 10 + Math.floor(guardRoll() * 7));
        nextRead = guardUntil + 12;
      }
    }
    // Confirmed hits get frame-perfect pursuit. Neutral still uses the
    // delayed observations below.
    if (master.crescent) return 0;
    // Challenge uses the same manual teleport input for either seat.
    if (g.ruleset.preset === "challenge-master" && g.clock >= g.masterTeleportNext &&
        !g.stop && !master.broken && !master.guard &&
        ["idle", "walk", "run", "rise", "fall", "crouch"].includes(master.state))
      return master.prev & attack ? 0 : shield | attack;
    if (human.state === "hit" && human.combo < 3 && g.ruleset.airDashing) {
      const gap = human.x - master.x;
      if (master.state === "attack" && master.connected)
        return master.dash || master.prev & dashKey ? 0 : dashKey | (gap < 0 ? left : right);
      if (master.state === "dash" && master.move === "pursuit") {
        const ahead = (gap + human.vx * 4) * master.face;
        if (master.t < 2 || (ahead > 46 && master.t < 8)) return 0;
        const height = master.y - human.y + (master.vy - human.vy) * 4;
        if (height > 18) return up | attack;
        if (ahead < 19) return attack;
        return (master.face < 0 ? left : right) | attack;
      }
    }
    if (master.state === "attack" && ["jab", "second"].includes(master.move))
      return master.connected && !master.attack && !(master.prev & attack) ? attack : 0;
    if (master.state === "attack" && master.platform < 0 && !master.spent && master.t < 10) return 0;
    if (g.stop && master.state === "shield") return 0;
    if (g.stop || master.state === "hit") return base;
    const grounded = master.platform >= 0;
    const mobile = ["idle", "walk", "run", "dash", "crouch"].includes(master.state);
    if (master.guard) {
      guardUntil = 0;
      counter = true;
      return 0;
    }
    const canGuard = mobile || ["shield", "rise", "fall"].includes(master.state);
    if (tick >= guardFrom && tick < guardUntil && canGuard && master.move !== "gale" &&
        !master.broken && master.shield > 12 && g.ruleset.shield &&
        (grounded || g.ruleset.airShield)) {
      if (master.state === "dash" && master.t <= rules.galeForce.shieldInputWindow) return 0;
      return shield;
    }
    // Neutral movement and punish choices use a 10–13 frame delay.
    if (past.length < 11) return 0;
    const reaction = Math.min(past.length - 1, 10 + Math.floor(random() * 4));
    const old = past[past.length - reaction - 1];
    const dx = old.x + Math.max(-28, Math.min(28, old.vx * reaction * .85)) - master.x;
    const d = Math.abs(dx), toward = dx < 0 ? left : right, away = dx < 0 ? right : left;
    const dy = master.y - old.y;
    const closing = old.vx * Math.sign(master.x - old.x) > .28;
    const habitsReady = samples >= 36;
    const sameApproach = habitsReady && Math.max(leftApproaches, rightApproaches) / Math.max(1, leftApproaches + rightApproaches) > .7;
    const shieldHabit = habitsReady && shielding / samples > .19;
    const strikeHabit = habitsReady && strikes / samples > .29;
    const jitter = random();
    const facing = master.face === Math.sign(dx);
    const burst = old.state === "dash" || old.state === "run" || old.state === "squat";
    const aerial = old.state === "rise" || old.state === "fall";
    // A blocked cross-up is safer to punish with a short-hop neutral air.
    // In front, drop shield and keep the grounded jab confirm available.
    if (counter) {
      counter = false;
      if (master.state === "shield" && grounded && d < 42)
        return !facing || dy > 12 ? jump | attack : 0;
    }
    if (master.state === "shield") return grounded && d > 30 ? toward | jump : 0;
    if (grounded && (mobile || master.state === "land") && master.move !== "gale" &&
        !closing && dy > -24 && (dy > 28 || d >= 30 && d < 60 && !old.shield))
      return toward | jump;
    if (grounded && Math.abs(dy) < 24 && d < 32 && !old.shield && facing &&
        (mobile || master.state === "release" || master.state === "land")) {
      if (master.state === "dash" || master.state === "run") return 0;
      return master.prev & attack ? 0 : attack;
    }
    // Short-hop out of a dash, then accelerate into blade range near
    // the apex. Save the second jump for opponents taking the high route.
    if (master.state === "squat") return toward | (dy > 40 ? jump : 0);
    if (!grounded && (mobile || master.state === "rise" || master.state === "fall") && master.move !== "gale") {
      if (dy > 30 && master.vy >= -1 && master.jumps && g.ruleset.aerialJumps)
        return toward | jump;
      if (d < 42 + Math.max(0, Math.sign(dx) * master.vx * 4) && dy > -32 && dy < 42) {
        if (dy > 18) return up | attack;
        if (dy < -22 && master.vy < 0) return toward;
        return attack | (d < 21 ? 0 : toward);
      }
      if (master.airDashAvailable && g.ruleset.airDashing && d > 49 && Math.abs(dy) < 50 &&
          !(master.prev & dashKey)) return toward | dashKey;
      return toward | (dy < -30 && master.vy >= 0 ? down : 0);
    }
    if (grounded && mobile && master.move !== "gale" && Math.abs(dy) < 38) {
      const dash = (dir: number) => dir | (master.state === "dash" || master.prev & dashKey ? 0 : dashKey);
      const floor = g.platforms[master.platform];
      const room = away === left ? master.x - floor.x : floor.x + floor.w - master.x;
      // Don't start a full dash into an incoming jump during Gale's input window.
      if (closing && (burst || aerial) && d < 98 + dashReach) {
        if (d < 64) return (dy > 12 ? up : toward) | attack;
        return toward | jump;
      }
      if (tick < retreatUntil && d < 84) return away;
      if (d > 40 && d < 72 && (closing || old.shield || strikeHabit) && tick - lastFeint > 25 &&
          room > dashReach + 6 && jitter < .6) {
        lastFeint = lastApproach = tick;
        retreatUntil = tick + 4;
        return dash(away);
      }
      if (!closing && d > 37 && (master.state !== "dash" || master.t >= 3) &&
          (d < 108 || master.state === "dash")) return toward | jump;
      if (d > 74) return dash(toward);
      if (d > dashReach - 4 && d <= 74 && !closing && !old.shield && old.state !== "attack")
        return master.state === "dash" ? toward : dash(toward);
    }
    // Repeated shielders get a Gale only when the spacing is close enough to
    // connect. Otherwise Karasu holds the tip range and makes them move.
    if (grounded && mobile && !master.broken && !(master.prev & dashKey) && master.move !== "gale" &&
        shieldHabit && old.state === "shield" && d < 38 && jitter < .38)
      return toward | dashKey | shield;
    // Punish recovery and obvious aerial drift from the observed position,
    // with an up slash under a launch and a forward slash at tip range.
    if ((old.state === "attack" && old.t > 7 && old.left > 0 || old.state === "land" || old.state === "release") && d < 62 && jitter < .75) {
      if (dy > 17 && dy < 63) return up | attack;
      if (d > 30) return toward | attack;
      return (dy < -12 ? down : 0) | attack;
    }
    // Chase a launched player along the delayed trajectory. Small variation
    // in the jump/grounded route makes the follow-up harder to read.
    if (old.state === "hit" && d < 76 && jitter < .7) {
      if (dy > 24 && master.jumps > 0) return toward | jump;
      if (Math.abs(dy) < 33 && d < 47) return toward | attack | (strikeHabit && jitter < .35 ? up : 0);
      return toward | (dy > 40 ? jump : 0);
    }
    // Space shield contact with the outside of the blade and drift away.
    // This is a real move pose with real hitboxes, not reduced recovery.
    if (old.state === "shield" && d > 31 && d < 54 && jitter < .54) {
      if (master.platform < 0) return away | attack;
      if (d > 42) return toward | attack;
      return away;
    }
    // Predictable approaches are met with a dash-dance or low intercept;
    // habit tracking only changes timing and direction, never input access.
    if (sameApproach && d > 27 && d < 58 && closing && tick % 31 < 3 && jitter < .76)
      return (d < 39 ? down | attack : away) | (d > 48 ? toward : 0);
    if (tick - lastApproach < 3) return base & ~attack;
    if (d < 36 && Math.abs(dy) < 35 && jitter < .31)
      return (d < 21 ? away : toward) | attack | (dy > 12 ? up : 0);
    if (strikeHabit && old.state !== "attack" && d < 73 && d > 46 && jitter < .22)
      return toward | dashKey;
    return base;
  };
}
