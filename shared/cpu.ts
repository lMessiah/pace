import { canDropThrough } from "./stage";
import { footwork } from "./footwork";
import { K, type Game } from "./api";
import { hibikiId, jumpSquat, hasGaleForce, roster, rules, fighterStats } from "./sim";
const { jump, attack, shield, up, down, left, right, dash: dashKey } = K;
// Read spacing on a separate clock so a feint can bait a real crouch.
// Only the fighter's own hitstop confirms that it is time to counter.
function fudoRead(seed: number, level: number) {
  let next = 0, until = 0;
  let rng = Math.imul(seed - 1, 0x9e3779b1) ^ 0x75b1c91c;
  return (g: Game, i: number, dx: number, dy: number, threat: boolean) => {
    const f = g.p[i];
    if (g.phase !== "fight") {
      next = until = 0;
      return;
    }
    if (f.platform < 0 || canDropThrough(g.stage, f.platform) ||
        !["idle", "walk", "run", "crouch"].includes(f.state)) {
      until = 0;
      return;
    }
    if (f.state === "crouch" && (g.stop || f.attack)) {
      until = 0;
      next = g.clock + 18;
      // Buffer a jab during freeze, turning with a slash on a cross-up.
      const behind = Math.sign(dx) !== f.face;
      return attack | (behind ? (dx < 0 ? left : right) : dy > 18 ? up : 0);
    }
    if (g.stop) return;
    if (g.clock < until) return down;
    if (g.clock < next || Math.abs(dx) > 49 || dy < -14 || dy > 39) return;
    next = g.clock + [42, 34, 26, 22][level];
    rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0;
    const chance = [.12, .32, .62, .79][level] * (threat ? 1 : .76);
    if (rng / 4294967296 >= chance) return;
    until = g.clock + [8, 10, 13, 15][level];
    return down;
  };
}

// Plans are short strings of legal held inputs. Opponent information comes
// exclusively from delayed observations taken before either side acts.
export function bot(level = 1, seed = 873, delay = [21, 17, 14, 12][level]) {
  const fudo = fudoRead(seed, level);
  const mix = level >= 2 ? footwork(level, seed ^ 0x3adc66e9) : undefined;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  // Guard reads have their own clock and RNG. Changing an attack cue cannot
  // advance a guard roll through the movement or punish branches.
  let guardSeed = (seed ^ 0x517cc1b7) >>> 0;
  const guardRoll = () =>
    (guardSeed = (Math.imul(guardSeed, 1664525) + 1013904223) >>> 0) / 4294967296;
  let nextLow = 0;
  let nextRead = 0, blockAt = -1;
  const skill = [0.38, 0.63, 0.81, 0.94][level];
  const mastery = [0.22, 0.46, 0.72, 0.96][level];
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
    pressure = 0;
  const hold = (mask: number, n: number) => {
    for (let k = 0; k < n; k++) plan.push(mask);
  };
  function dash(dir: number) {
    hold(0, 1);
    hold(dir | dashKey, 1);
    hold(dir, 5);
    hold(0, 4);
  }
  return (g: Game, i: number): number => {
    if (g.phase !== "fight") {
      fudo(g, i, 0, 0, false);
      mix?.reset();
      plan.length = history.length = 0;
      lastJump = -90;
      lastShield = -60;
      pressure = guardHabit = 0;
      nextLow = nextRead = 0;
      blockAt = -1;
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
    if (f.id === hibikiId && f.state === "shield" && !f.guard && d < 56 &&
        (o.state === "attack" || o.state === "dash") && !(f.prev & attack)) return shield | attack;
    const trait = roster[f.id]?.strength.kind;
    const boulder = trait === "shieldstunReceived";
    const sentinel = trait === "crouchCancel";
    const gale = trait === "galeForce";
    const canGuard = g.ruleset.shield && !f.broken && !f.guardExit;
    const mobile = ["idle", "walk", "run", "crouch"].includes(f.state);
    // Ren aims inside the blade while steering. Keep the full attack range.
    const spacing = roster[f.id]?.blade === "Hilt" ? 19 : roster[f.id]?.reach ?? 34,
      blocking = o.state === "shield",
      strike = o.state === "attack";
    const jumpIn = o.platform < 0 && !blocking && o.state !== "hit" && (o.vy >= -1 || dy < 24);
    if (sentinel && (jumpIn || (f.state === "crouch" && (g.stop || f.attack)))) {
      const read = fudo(g, i, dx, dy, true);
      if (read !== undefined) {
        plan.length = 0;
        mix?.reset();
        return read;
      }
    }
    if (blocking && !air && mobile && !g.stop && d < 47 && Math.abs(dy) < 15 &&
        toward === forward && g.tick >= nextLow && !(f.prev & attack)) {
      nextLow = g.tick + [48, 34, 22, 14][level];
      if (random() < [.18, .43, .73, .96][level]) {
        plan.length = 0;
        if (f.state === "run") { hold(down | attack, 1); return down; }
        return down | attack;
      }
    }
    guardHabit = 0.975 * guardHabit + 0.025 * Number(blocking);
    pressure = 0.97 * pressure + 0.03 * Number(strike);
    if (f.guard && blockAt < 0) blockAt = g.tick;
    if (f.state !== "shield") blockAt = -1;
    if (f.state === "hit") {
      mix?.reset();
      plan.length = 0;
      const tech =
        edge ||
        (f.vy > 2 &&
          g.platforms.some(
            (p) =>
              f.x >= p.x && f.x <= p.x + p.w && p.y > f.y && p.y - f.y < 26,
          ));
      // Daigo steers launches back toward the stage and down to tech.
      if (trait === "directionalInfluence" && random() < mastery)
        return (f.x < 240 ? right : left) | down | (tech ? shield : 0);
      return (
        (edge ? toward : away) |
        (dy < 0 ? up : down) |
        (tech && random() < skill * 0.35 ? shield : 0)
      );
    }
    if (g.stop) return f.state === "shield" && plan[0] === shield ? shield : 0;
    if (
      f.state === "attack" &&
      f.connected &&
      ["jab", "second"].includes(f.move) &&
      f.t >= 6 &&
      random() < skill
    )
      return f.prev & attack ? 0 : attack;
    // Predict the approach from delayed spacing, never from attack startup.
    // Feints on the same trajectory draw the same commitment. A missed read
    // stays missed until the next polling interval.
    const overhead = o.platform < 0 && o.state !== "hit";
    const closing = o.vx * dx < -0.5;
    const incoming = o.platform < 0 && dy > -24 && dy < 66 &&
      d < (closing ? 72 : 48) && (o.vy >= -1 || (closing && dy < 36) ||
      (boulder && d < 42 && dy < 40));
    const defender = boulder || sentinel;
    if (g.tick >= nextRead) {
      nextRead = g.tick + 7 + Math.floor(guardRoll() * 5);
      const roll = guardRoll();
      const close = Math.abs(dy) < 30 && d < (boulder ? 64 : 51);
      const chance = boulder ? mastery * (incoming ? .85 : 1) :
        sentinel ? mastery * (incoming || closing ? .72 : .34) :
        skill * (incoming || closing ? .27 : .10);
      const ready = mobile || f.state === "rise" || f.state === "fall" ||
        (f.state === "land" && f.left <= rules.buffer);
      if ((incoming || close) && ready && canGuard && (!air || g.ruleset.airShield) &&
          f.shield > (sentinel ? 18 : defender ? 24 : 32) &&
          g.tick - lastShield > (boulder ? 30 : sentinel ? 38 : 47) &&
          roll < chance) {
        lastShield = g.tick;
        plan.length = 0;
        const lead = incoming ? Math.max(0, Math.round(dy / 6)) : 0;
        hold(shield, (boulder ? 14 + Math.round(8 * mastery) : sentinel ? 14 : 11) + lead);
        hold(0, 2);
      }
    }
    // Count hitstop toward recognition time, without a frame-one release.
    if (boulder && blockAt >= 0 && g.tick - blockAt >= delay &&
        plan[0] === shield && random() < mastery) {
      plan.length = 0;
      hold(0, 2);
      if (d < 40) {
        if (!air && overhead && dy > 10) hold(jump | attack, 1);
        else hold(attack | (dy > 17 ? up : d > 25 ? toward : 0), 1);
      }
    }
    // Brake before committing a normal. Save rush for occasional chases.
    const execute = () => {
      const key = plan[0] ?? 0;
      if (!air && (key & attack) && (f.state === "dash" || f.state === "run") &&
          !(chasing && d > 30 && !blocking && random() < .18)) return 0;
      plan.shift();
      return key;
    };
    const pause = Math.floor(2 + random() * delay * 0.55);
    const precise = random() < skill;
    const punish =
      (strike && o.left < delay + 12) ||
      ["land", "release", "hit"].includes(o.state);
    const chasing = o.combo > 0 || punish;
    if (mix && roster[f.id]) {
      // A grounded landing supersedes drift left over from an aerial.
      if (f.state === "land" && !plan.includes(shield) && !plan.some(key => key & attack))
        plan.length = 0;
      const movement = mix.move(g, i, { dx, dy, closing, punish: chasing, pressure, hp: o.hp }, plan.length > 0);
      if (movement !== undefined) {
        if (movement & jump) lastJump = g.tick;
        return movement;
      }
    }
    // Cancel a ground approach into a low aerial instead of braking in
    // striking range. Keep Gale Force itself committed.
    if (gale && !air && f.state === "dash" && f.move !== "gale" &&
        f.t === 4 && d > 30 && d < 94 && dy > -24 && dy < 48 &&
        g.tick - lastJump > 23 && random() < mastery) {
      plan.length = 0;
      lastJump = g.tick;
      hold(jump | toward, 1);
      hold(d < 50 ? 0 : toward, rules.squat);
    }
    if (plan.length) return execute();
    // Leave Iwa free to shield on the first actionable frame. A buffered
    // swing during recovery would commit him before the jump-in arrives.
    if (precise && (f.state === "land" || (boulder && !air && !mobile &&
        f.state !== "shield" && f.state !== "dash"))) return 0;
    const specialize = random() < mastery;
    const peel = !edge && d < spacing - 5 && o.combo === 0;

    const jumpAt = (full: boolean, steer = toward) => {
      lastJump = g.tick;
      // Hold through the launch frame for full jumps. Re-aim just after takeoff.
      const duration = air ? 1 : jumpSquat(f.id) + 1;
      hold(jump | steer, full ? duration : 1);
      hold(steer, full ? 1 : duration);
    };
    const near = Math.abs(dy) < 30;
    const floor = g.platforms[f.platform];
    const room = floor && (away === left ? f.x - floor.x : floor.x + floor.w - f.x);
    const tip = trait === "bladeTip", hilt = trait === "bladeHilt";
    const assault = trait === "shieldstunInflicted";
    const swallow = trait === "extraAirJump", current = trait === "airDrift";
    const retreat = !edge && room > 22;
    const approach = d < 116 && dy > -24 && dy < 92;
    const hopReady = g.tick - lastJump > 46 - 23 * mastery && !(f.prev & jump);
    // Keep guaranteed close punishes. Else vary the route to blade range.
    const hopChance = .10 + .62 * mastery + (overhead ? .18 : 0) +
      (current || swallow ? .2 : 0) + (assault && blocking ? .22 : 0);
    if (!air && mobile && approach && hopReady && !(punish && near && d < 34) &&
        !(defender && incoming) && !(boulder && near && d < 64 && g.tick - lastShield > 32 && canGuard && f.shield > 24) &&
        !(gale && d > 53 && !overhead && f.state !== "run") &&
        random() < hopChance) {
      // Rei fades out of close pressure. Ren crosses up. Kaede lands late
      // on a shield. Iwa and Daigo can meet a jumper without giving up center.
      const fade = specialize && retreat && d < (tip ? 25 : 16) && (tip || current);
      const vertical = d < (hilt ? 10 : 24) && !assault;
      // Daigo holds center against a high approach and steers back on hit.
      const anchor = trait === "directionalInfluence" && specialize && overhead && d < 40;
      jumpAt(dy > 34 && (o.vy < 1 || dy > 54), fade ? away : vertical || anchor ? 0 : toward);
    } else if (!air && mobile && near && specialize && trait === "bladeTip" &&
               d < 31 && !edge && room > 16 && !punish) {
      hold(away, Math.min(7, Math.ceil((32 - d) / 2)));
      hold(toward | attack, 1);
      hold(0, 3);
    } else if (!air && mobile && near && specialize && trait === "bladeHilt" &&
               d > 22 && d < 46 && !strike) {
      hold(toward, Math.ceil((d - 20) / 3));
      hold(attack, 1);
      hold(0, 2);
    } else if (!air && mobile && near && specialize && trait === "shieldstunInflicted" &&
               (blocking || guardHabit > .25) && d < 54) {
      if (d > 35) hold(toward, Math.ceil((d - 35) / 2));
      hold(toward | attack, 1);
      hold(0, 3);
    } else if (!air && mobile && gale && specialize && Math.abs(dy) < 44 &&
               (d > 53 || (d < 22 && !chasing && room > 60 && random() < .4))) {
      dash(d > 53 ? toward : away);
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
      // Project to the first active frames. Recheck height as the opponent
      // falls so a rising intercept can become a landing aerial.
      const lead = precise ? 4 : 1;
      const gap = dx - f.vx * lead;
      const height = dy + (f.vy - (overhead ? o.vy : 0)) * lead;
      const range = Math.abs(gap);
      const side = gap > 0 ? right : left;
      const fade = !edge && (tip || current) && specialize;
      const steer = fade && range < 24 && f.vx * gap > 0 ? 3 - side :
        range > (hilt ? 12 : 26) ? side : 0;
      const free = f.state === "rise" || f.state === "fall";
      if (!free) {
        // Preserve drift through recovery instead of buffering another swing.
        // Tapping the same direction twice would cancel the swing into a dash.
        const lastTap = steer === left ? f.lastL : f.lastR;
        const cancel = !(f.prev & steer) && g.tick - lastTap <= rules.tap;
        hold(cancel ? 0 : steer, 2);
      } else if (hasGaleForce(f.id) && f.airDashAvailable && g.ruleset.airDashing &&
          !blocking && d >= 18 && d <= 40 && Math.abs(dy) < 27 &&
          ((punish && precise) || random() < (gale ? .12 + .52 * mastery : .12 * skill))) {
        hold(toward | dashKey | shield, 1);
        hold(0, 1);
      } else if (g.ruleset.aerialJumps && f.jumps && g.tick - lastJump > 10 &&
                 f.vy > -1 && specialize && (height > 40 ||
                 (swallow && f.jumps > 1 && d < 54 && (strike || blocking)))) {
        jumpAt(true, d < 18 ? 0 : toward);
      } else if (range < 29 && height > 18 && height < 58) {
        hold(up | attack, 1);
        hold(steer, 4);
      } else if (Math.abs(dx - f.vx * 8) < 20 && dy < -36 && dy > -83 &&
                 f.vy >= -1 && f.vy < 2.8 && !landing) {
        hold(down | attack, 1);
        hold(steer, 5);
      } else if (range < 43 && Math.abs(height) < 32 &&
                 !(assault && specialize && blocking && f.vy < -1 && !overhead)) {
        const neutral = range < (hilt ? 23 : 15) && !tip;
        hold(attack | (neutral ? 0 : side), 1);
        // Carry the blade through startup before Nami drifts out of reach.
        hold(assault && blocking ? toward : neutral ? 0 : side, 3);
        if (current && specialize && !edge) hold(3 - side, 4);
      } else if (g.ruleset.airDashing && specialize && d > 49 && d < 99 &&
                 Math.abs(height) < 36 && !(f.prev & dashKey) &&
                 (gale ? f.airDashAvailable : (hilt || assault || chasing))) {
        hold(toward | dashKey, 1);
        hold(toward, 3);
      } else if (dy < -28 && f.vy >= 0 && !f.fast && !landing && precise) {
        hold(down | steer, 1);
        // Tapping the same direction twice would cancel the swing into a dash.
        const lastTap = steer === left ? f.lastL : f.lastR;
        const cancel = !(f.prev & steer) && g.tick - lastTap <= rules.tap;
        hold(cancel ? 0 : steer, 2);
      } else hold(steer, precise ? 2 : pause);
    } else if (canDropThrough(g.stage, f.platform) && dy < -28) {
      hold(down, 1);
      hold(toward, 5);
    } else if (
      hasGaleForce(f.id) && d >= 18 && d <= 40 && Math.abs(dy) < 27 &&
      !blocking && (punish && precise || random() < (gale ? .12 + .52 * mastery : .12 * skill))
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
      d < 96 &&
      d > 48 &&
      g.tick - lastJump > 45 &&
      random() < (chasing ? 0.03 : 0.24)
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
    return execute();
  };
}

// Grandmaster uses Expert's legal policy as its foundation, then adjusts its
// spacing and punish choices from a short delayed record of player habits.
// Only already-applied inputs enter this queue; it never sees future keys.
export function grandmaster(seed = 20261228) {
  const expert = bot(3, seed, 12);
  const fudo = fudoRead(seed, 3);
  let rng = seed >>> 0, tick = 0;
  const random = () => (rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0) / 4294967296;
  const past: { range: number; height: number; mask: number; x: number; y: number; vx: number; vy: number; state: string; t: number; move: string; face: number; shield: boolean; left: number; combo: number }[] = [];
  const dashReach = rules.dash * fighterStats(9).groundDash * rules.duration;
  // Separate guard rolls from movement RNG so a new attack cannot change
  // a planned read by changing how many movement decisions were made.
  let guardSeed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  const guardRoll = () => (guardSeed = (Math.imul(guardSeed, 1664525) + 1013904223) >>> 0) / 4294967296;
  let blockedAt = -1;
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
      fudo(g, i, 0, 0, false);
      blockedAt = -1;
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
    if (g.ruleset.cheats?.special && g.clock >= g.masterTeleportNext &&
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
    if (master.guard && blockedAt < 0) blockedAt = tick;
    if (master.state !== "shield") blockedAt = -1;
    const seen = past[past.length - 11];
    if (seen && (master.state === "crouch" || (!seen.shield && seen.state !== "hit" && tick >= guardUntil))) {
      const gap = seen.x - master.x;
      const read = fudo(g, i, gap + seen.vx * 7, master.y - seen.y,
        seen.vx * gap < -.5 || seen.state === "attack");
      if (read !== undefined) return read;
    }
    if (g.stop && master.state === "shield") return tick < guardUntil ? shield : 0;
    if (g.stop || master.state === "hit") return base;
    const grounded = master.platform >= 0;
    const mobile = ["idle", "walk", "run", "dash", "crouch"].includes(master.state);
    if (blockedAt >= 0 && tick - blockedAt >= 12) {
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
    if (grounded && mobile && facing && old.shield && d < 45 && Math.abs(dy) < 14 && !(master.prev & attack))
      return master.state === "run" ? down : down | attack;
    // A held jump through Karasu's two-frame squat gives a full jump.
    // Release on the way up so the next aerial jump has a fresh edge.
    if (master.state === "squat") return toward | (dy > 40 ? jump : 0);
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
    if (!grounded && (mobile || master.state === "rise" || master.state === "fall") && master.move !== "gale") {
      if (dy > 30 && master.vy >= -1 && master.jumps && g.ruleset.aerialJumps)
        return toward | (master.prev & jump ? 0 : jump);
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
      const room = !floor ? 0 : away === left ? master.x - floor.x : floor.x + floor.w - master.x;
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

// Toki retreats to the far roost when ahead and whiff-punishes when behind.
export function clockOpponent(seed: number) {
  const punish = bot(3, seed, 6);
  let jumpUntil = 0, nextDash = 0, nextJump = 0;
  return (g: Game, i: number) => {
    const base = punish(g, i), f = g.p[i], rival = g.p[1-i];
    if (g.phase !== "fight") {
      jumpUntil = nextDash = nextJump = 0;
      return 0;
    }
    const dx = rival.x - f.x, distance = Math.abs(dx), height = rival.y - f.y;
    const corner = dx > 0 ? f.x < 76 : f.x > 404;
    const away = dx > 0 ? left : right;
    const escape = corner ? 3 - away : away;
    if (f.state === "hit") return base;
    const toward = 3 - away;
    const close = distance < 55 && Math.abs(height) < 33;
    const threat = rival.state === "attack" && rival.t < 11 && close;
    if (f.guard || g.stop) return f.state === "shield" ? shield : 0;
    if (f.state === "shield") {
      if (threat) return shield;
      if (close && !f.guard && f.platform >= 0) return jump | attack;
      return away | dashKey;
    }
    if (threat && !f.broken && f.shield > 15 && !f.guardExit && !f.connected)
      return shield;
    // Finish a confirmed jab string even when the next retreat is due.
    if (f.state === "attack" && f.connected && ["jab","second"].includes(f.move))
      return f.prev & attack ? 0 : attack;
    if (close && !(f.prev & attack)) {
      if (f.platform < 0) return attack | (height > 18 ? down : height < -18 ? up : 0);
      if (f.state === "run" || f.state === "dash") return attack;
      if (f.face !== Math.sign(dx)) return toward;
      if (height < -16) return up | attack;
      if (distance < 41) return attack | (rival.state === "shield" ? down : 0);
      return toward | attack;
    }
    // Approach a deficit, but only probe occasionally while tied.
    if (f.hp < rival.hp || (f.hp === rival.hp && (g.tick % 180 < 75 || g.suddenDeath))) {
      if (distance > 54 || Math.abs(height) > 30) return base;
    }
    if (corner && distance > 145 && f.y < 120 && f.platform > 0) return 0;
    if (g.tick < jumpUntil) return escape | jump;
    if ((corner || distance < 90 || f.y > 160) && g.tick >= nextJump &&
        (f.platform >= 0 || f.jumps && f.vy >= -1)) {
      jumpUntil = g.tick + 9;
      nextJump = g.tick + 19;
      return escape | jump;
    }
    if (distance < 130 && g.tick >= nextDash && (f.platform >= 0 || f.airDashAvailable)) {
      nextDash = g.tick + 20;
      return escape | dashKey;
    }
    return corner && distance > 145 ? 0 : escape;
  };
}
