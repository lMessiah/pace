const PAGE = "__PACE_PAGE__";
const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const json = (value, status = 200) =>
  new Response(JSON.stringify(value), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
const makeCode = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(6)))
    .map((n) => CODE_CHARS[n & 31])
    .join("");
const makeKey = () => crypto.randomUUID().replaceAll("-", "");
const fail = (message, status = 400) => json({ error: message }, status);
const validCode = (code) => /^[A-HJ-NP-Z2-9]{6}$/.test(code);
const STANDARD_RULES = { preset:"standard", hp:[100,100], timer:5400, bestOf:3, shield:true, airShield:true, aerialJumps:true, airDashing:true, damage:1, knockback:1, randomFighters:false, randomStage:false, seed:1 };
const safeJson = (value) => { try { return JSON.parse(value || "{}"); } catch { return {}; } };
function rulesFor(raw) {
  if (!raw || typeof raw !== "object") raw = {};
  const presets = ["standard","one-cut","blitz","endurance","iron-duel","mirror","king-of-the-hill","classic","random-duel","custom","challenge-master"];
  const p = presets.includes(raw.preset) ? raw.preset : "standard";
  const out = { ...STANDARD_RULES, preset:p, hp:[100,100] };
  if (p === "one-cut") out.hp=[1,1];
  if (p === "blitz") out.timer=1800;
  if (p === "endurance") { out.hp=[300,300]; out.timer=10800; }
  if (p === "iron-duel") out.shield=false;
  if (p === "king-of-the-hill") out.timer=0;
  if (p === "classic") { out.aerialJumps=false; out.airDashing=false; }
  if (p === "random-duel") { out.randomFighters=true; out.randomStage=true; }
  const hp=Array.isArray(raw.hp)&&raw.hp.length===2?raw.hp:out.hp;
  return {
    ...out,
    ...(raw.cheats && {cheats:{
      ...(raw.cheats.special === true && {special:true}),
      permanent:raw.cheats.permanent===true, gravity: Number.isFinite(raw.cheats.gravity) && raw.cheats.gravity > 0
        ? Math.max(.05, Math.min(3, raw.cheats.gravity)) : 0,
      jumps: raw.cheats.jumps === true,
      vampire: raw.cheats.vampire === true,
      glass: raw.cheats.glass === true,
      ...(Number.isFinite(raw.cheats.stretch) && raw.cheats.stretch > 0 && {stretch: Math.max(.1,Math.min(4,raw.cheats.stretch))}),
      turbo: raw.cheats.turbo === true,
      combo:Number.isFinite(raw.cheats.combo)&&raw.cheats.combo>0?Math.max(.05,Math.min(10,raw.cheats.combo)):0
    }}),
    hp:hp.map((n)=>Number.isFinite(n)?Math.max(1,Math.min(999,Math.round(n))):100),
    timer:Number.isInteger(raw.timer)?Math.max(0,Math.min(21600,raw.timer)):out.timer,
    bestOf:[1,3,5].includes(raw.bestOf)?raw.bestOf:3,
    shield:typeof raw.shield==="boolean"?raw.shield:out.shield,
    airShield:typeof raw.airShield==="boolean"?raw.airShield:out.airShield,
    aerialJumps:typeof raw.aerialJumps==="boolean"?raw.aerialJumps:out.aerialJumps,
    airDashing:typeof raw.airDashing==="boolean"?raw.airDashing:out.airDashing,
    damage:Number.isFinite(raw.damage)?Math.max(.25,Math.min(3,raw.damage)):1,
    knockback:Number.isFinite(raw.knockback)?Math.max(.25,Math.min(3,raw.knockback)):1,
    randomFighters:!!raw.randomFighters, randomStage:!!raw.randomStage,
    seed:Number.isSafeInteger(raw.seed)?Math.max(1,Math.min(2147483647,raw.seed)):1,
  };
}
const defaultIceServers = [
  { urls: "stun:stun.cloudflare.com:3478" },
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:global.stun.twilio.com:3478" },
];
function iceServers(env) {
  if (typeof env.PACE_ICE_SERVERS !== "string" || !env.PACE_ICE_SERVERS) return defaultIceServers;
  try {
    const parsed = JSON.parse(env.PACE_ICE_SERVERS);
    if (!Array.isArray(parsed) || parsed.length < 1 || parsed.length > 8) return defaultIceServers;
    if (parsed.some((server) => !server || typeof server.urls !== "string" && !Array.isArray(server.urls) ||
      (typeof server.urls === "string" ? [server.urls] : server.urls).some((url) =>
        typeof url !== "string" || !/^(stun|stuns|turn|turns):/i.test(url)))) return defaultIceServers;
    return parsed;
  } catch {
    return defaultIceServers;
  }
}

async function body(request) {
  const raw = await request.text();
  if (raw.length > 65536) throw new Error("Request is too large");
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error("Invalid request");
  }
}

async function seatFor(env, code, key) {
  if (!validCode(code) || typeof key !== "string" || key.length !== 32)
    return null;
  return env.DB.prepare(
    "SELECT seat, fighter, costume, ready FROM pace_seats WHERE code=? AND seat_key=?",
  )
    .bind(code, key)
    .first();
}

async function state(env, code, key, now, after = 0) {
  const seat = await seatFor(env, code, key);
  if (!seat) return null;
  await env.DB.batch([
    env.DB.prepare("UPDATE pace_seats SET last_seen=? WHERE code=? AND seat=?").bind(now, code, seat.seat),
    env.DB.prepare("UPDATE pace_rooms SET touched=? WHERE code=?").bind(now, code),
  ]);
  const room = await env.DB.prepare(
    "SELECT stage, best_of, rules_json, match_no, started, touched FROM pace_rooms WHERE code=?",
  )
    .bind(code)
    .first();
  if (!room || now - room.touched > 900000) {
    await env.DB.prepare("DELETE FROM pace_rooms WHERE code=?").bind(code).run();
    return null;
  }
  const rows = await env.DB.prepare(
    "SELECT seat, fighter, costume, ready, last_seen FROM pace_seats WHERE code=? ORDER BY seat",
  )
    .bind(code)
    .all();
  const seats = [null, null];
  for (const row of rows.results || []) seats[row.seat] = row;
  const signals = await env.DB.prepare(
    "SELECT id, kind, session_id, payload FROM pace_signals WHERE code=? AND id>? AND sender<>? ORDER BY id LIMIT 32",
  )
    .bind(code, Math.max(0, Math.trunc(after)), seat.seat)
    .all();
  await env.DB.prepare("DELETE FROM pace_signals WHERE created_at<?")
    .bind(now - 900000)
    .run();
  return {
    i: seat.seat,
    code,
    stage: room.stage,
    bestOf: rulesFor(safeJson(room.rules_json)).bestOf,
    ruleset: rulesFor(safeJson(room.rules_json)),
    costumes: seats.map((s) => s?.costume ?? 0),
    match: room.match_no,
    started: !!room.started,
    names: seats.map((s, i) => (s ? `Guest ${i + 1}` : "")),
    connected: seats.map((s) => !!s && now - s.last_seen < 15000),
    ids: seats.map((s) => s?.fighter ?? 0),
    ready: seats.map((s) => !!s?.ready),
    iceServers: iceServers(env),
    signals: signals.results || [],
  };
}

async function roomAPI(request, env, action) {
  const m = await body(request);
  const now = Date.now();
  if (action === "relay") {
    // One replaceable mailbox per authenticated seat. Never append a log of
    // gameplay or expose a seat key to its opponent.
    const seat = await seatFor(env, m.code, m.key);
    if (!seat) return fail("Room or seat expired", 404);
    if (!Number.isSafeInteger(m.match) || m.match < 1 || typeof m.build !== "string" ||
        m.build.length > 100 || !Number.isInteger(m.protocol)) return fail("Invalid relay");
    const payload = m.payload;
    if (seat.seat === 0) {
      if (payload?.match !== m.match || !Number.isSafeInteger(payload.game?.tick) ||
          !Array.isArray(payload.game.p) || payload.game.p.length !== 2 ||
          !Array.isArray(payload.pending) || !Array.isArray(payload.held)) return fail("Invalid checkpoint");
    } else if (!Array.isArray(payload) || payload.length > 32 ||
        payload.some(p => !Number.isSafeInteger(p?.seq) || !Number.isSafeInteger(p.frame) ||
          !Number.isInteger(p.mask) || p.mask < 0 || p.mask > 511)) return fail("Invalid inputs");
    const data = JSON.stringify({match:m.match, build:m.build, protocol:m.protocol, at:now, payload});
    const result = await env.DB.prepare(
      "UPDATE pace_seats SET relay=? WHERE code=? AND seat_key=? AND EXISTS (SELECT 1 FROM pace_rooms WHERE code=? AND match_no=?)"
    ).bind(data,m.code,m.key,m.code,m.match).run();
    if (!result.meta.changes) return fail("Match changed",409);
    const row = await env.DB.prepare("SELECT relay FROM pace_seats WHERE code=? AND seat=?")
      .bind(m.code,1-seat.seat).first();
    const other = safeJson(row?.relay);
    return json(other.match === m.match && (now-other.at < 4000 ||
      (seat.seat === 1 && other.payload?.game?.phase === "over")) ? other : null);
  }
  await env.DB.prepare("DELETE FROM pace_rooms WHERE touched<?")
    .bind(now - 900000)
    .run();
  if (action === "create") {
    let code = "";
    let key = makeKey();
    for (let attempt = 0; attempt < 8; attempt++) {
      code = makeCode();
      try {
        await env.DB.batch([
          env.DB.prepare("INSERT INTO pace_rooms(code, stage, best_of, rules_json, match_no, started, touched) VALUES(?,0,3,?,0,0,?)").bind(code, JSON.stringify(STANDARD_RULES), now),
          env.DB.prepare("INSERT INTO pace_seats(code, seat, seat_key, fighter, costume, ready, last_seen) VALUES(?,0,?,0,0,0,?)").bind(code, key, now),
        ]);
        const lobby = await state(env, code, key, now);
        return json({ ...lobby, key });
      } catch {
        // A code collision is rare; retry with a fresh code and seat key.
        key = makeKey();
      }
    }
    return fail("Could not create a room. Try again.", 503);
  }
  if (action === "join") {
    if (m.key) {
      const lobby = await state(env, m.code, m.key, now);
      return lobby ? json({ ...lobby, key: m.key }) : fail("Room or reconnect seat expired", 404);
    }
    if (!validCode(m.code)) return fail("Enter a valid six-character room code");
    const room = await env.DB.prepare("SELECT code FROM pace_rooms WHERE code=?").bind(m.code).first();
    if (!room) return fail("Room not found", 404);
    const key = makeKey();
    try {
      await env.DB.prepare(
        "INSERT INTO pace_seats(code, seat, seat_key, fighter, costume, ready, last_seen) VALUES(?,1,?,0,0,0,?)",
      )
        .bind(m.code, key, now)
        .run();
    } catch {
      return fail("Room is full", 409);
    }
    const lobby = await state(env, m.code, key, now);
    return lobby ? json({ ...lobby, key }) : fail("Room not found", 404);
  }
  const seat = await seatFor(env, m.code, m.key);
  if (!seat) return fail("Room or seat expired", 404);
  if (action === "poll") {
    const lobby = await state(env, m.code, m.key, now, m.after);
    return lobby ? json(lobby) : fail("Room expired", 404);
  }
  if (action === "select") {
    if (!Number.isInteger(m.id) || m.id < 0 || (m.id > 9 && m.id !== 12) || !Number.isInteger(m.stage) || m.stage < 0 || m.stage > 14 || ![1,3,5].includes(m.bestOf) || !Number.isInteger(m.costume) || m.costume < 0 || m.costume > 3)
      return fail("Invalid selection");
    const room = await env.DB.prepare("SELECT stage, best_of, rules_json, started FROM pace_rooms WHERE code=?").bind(m.code).first();
    if (!room || room.started) return fail("The match is already in progress", 409);
    const roomRules=rulesFor(safeJson(room.rules_json));
    const requestedRules=m.ruleset?rulesFor(m.ruleset):{...roomRules,bestOf:m.bestOf};
    if(new URL(request.url).hostname !== "pace-terrace-duel.homelessalex.chatgpt.site") {
      requestedRules.cheats = requestedRules.cheats?.special ? rulesFor({cheats:{special:true}}).cheats : undefined;
    }
    if(requestedRules.bestOf!==m.bestOf)return fail("Ruleset and match format disagree");
    const active = seat.seat === 0 ? requestedRules : roomRules;
    const masterAllowed = active.preset === "challenge-master" || active.cheats?.special;
    if(m.id===9 && !masterAllowed)return fail("Enable Special Characters or Challenge the Master to select Karasu");
    const requestedJson=JSON.stringify(requestedRules);
    const roomJson=JSON.stringify(roomRules);
    if(seat.seat===0 && requestedJson!==roomJson){
      await env.DB.batch([
        env.DB.prepare("UPDATE pace_rooms SET rules_json=?, touched=? WHERE code=?").bind(requestedJson,now,m.code),
        ...(!masterAllowed ? [env.DB.prepare("UPDATE pace_seats SET fighter=0, ready=0 WHERE code=? AND fighter=9").bind(m.code)] : []),
      ]);
    }
    if (seat.seat === 0 && room.stage !== m.stage) {
      await env.DB.batch([
        env.DB.prepare("UPDATE pace_rooms SET stage=?, touched=? WHERE code=?").bind(m.stage, now, m.code),
      ]);
    }
    if (seat.seat === 0 && room.best_of !== m.bestOf) {
      await env.DB.batch([
        env.DB.prepare("UPDATE pace_rooms SET best_of=?, touched=? WHERE code=?").bind(m.bestOf===1?3:m.bestOf, now, m.code),
      ]);
    }
    const currentBestOf = seat.seat === 0 ? requestedRules.bestOf : roomRules.bestOf;
    const selectionMatchesRoom = seat.seat === 0 || (m.bestOf === currentBestOf && requestedJson===roomJson);
    await env.DB.prepare("UPDATE pace_seats SET fighter=?, costume=?, ready=?, last_seen=? WHERE code=? AND seat=? AND ready=0")
      .bind(m.id, m.costume, m.ready === true && selectionMatchesRoom ? 1 : 0, now, m.code, seat.seat)
      .run();
    if(active.preset==="challenge-master"){
      const picks=await env.DB.prepare("SELECT fighter, ready FROM pace_seats WHERE code=? ORDER BY seat").bind(m.code).all();
      if(picks.results?.length===2&&picks.results.every((p)=>p.ready)&&Number(picks.results[0].fighter===9)+Number(picks.results[1].fighter===9)!==1){
        await env.DB.prepare("UPDATE pace_seats SET ready=0 WHERE code=?").bind(m.code).run();
      }
    }
    const started = await env.DB.prepare(
      "UPDATE pace_rooms SET started=1, match_no=match_no+1, touched=? WHERE code=? AND started=0 AND (SELECT COUNT(*) FROM pace_seats WHERE code=? AND ready=1)=2",
    )
      .bind(now, m.code, m.code)
      .run();
    if (started.meta.changes) await env.DB.prepare("UPDATE pace_seats SET ready=0 WHERE code=?").bind(m.code).run();
    const lobby = await state(env, m.code, m.key, now);
    return lobby ? json(lobby) : fail("Room expired", 404);
  }
  if (action === "finish") {
    if (seat.seat !== 0 || !Number.isInteger(m.match)) return fail("Invalid match completion", 403);
    await env.DB.prepare("UPDATE pace_rooms SET started=0, touched=? WHERE code=? AND match_no=?")
      .bind(now, m.code, m.match)
      .run();
    return json({ ok: true });
  }
  if (action === "leave") {
    if (seat.seat === 0) await env.DB.prepare("DELETE FROM pace_rooms WHERE code=?").bind(m.code).run();
    else await env.DB.prepare("DELETE FROM pace_seats WHERE code=? AND seat=1").bind(m.code).run();
    return json({ ok: true });
  }
  return fail("Unknown room action", 404);
}

async function signalAPI(request, env, action) {
  const m = await body(request);
  const now = Date.now();
  const seat = await seatFor(env, m.code, m.key);
  if (!seat) return fail("Room or seat expired", 404);
  if (action !== "send" || !["offer", "answer"].includes(m.kind) || typeof m.sessionId !== "string" || typeof m.payload !== "string" || m.payload.length > 60000)
    return fail("Invalid peer signal");
  if ((m.kind === "offer" && seat.seat !== 0) || (m.kind === "answer" && seat.seat !== 1))
    return fail("Invalid peer signal sender", 403);
  // Keep each generation in order. A delayed answer from an old ICE attempt
  // must not delete a newer offer that the other seat has not polled yet.
  // Clients accept only signals matching their current session id; old rows
  // are pruned by the normal 15-minute room cleanup.
  await env.DB.prepare(
    "INSERT INTO pace_signals(code, sender, session_id, kind, payload, created_at) VALUES(?,?,?,?,?,?)",
  ).bind(m.code, seat.seat, m.sessionId, m.kind, m.payload, now).run();
  return json({ ok: true });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("origin");
    if (origin && origin !== url.origin) return fail("Cross-origin request rejected", 403);
    if (url.pathname === "/health") return json({ ok: true });
    if (url.pathname === "/")
      return new Response(PAGE, {
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-cache",
          "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self' https://stun.cloudflare.com; img-src 'self' data:; media-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
          "x-content-type-options": "nosniff",
          "referrer-policy": "same-origin",
        },
      });
    if (!url.pathname.startsWith("/api/")) return fail("Not found", 404);
    if (request.method !== "POST" || !request.headers.get("content-type")?.startsWith("application/json"))
      return fail("JSON POST required", 415);
    const action = url.pathname.slice("/api/".length);
    if (action === "me" || action === "login" || action === "register" || action === "logout" || action === "cpu")
      return fail("Accounts and persistent statistics are not enabled on this hosted build yet", 503);
    try {
      if (action.startsWith("room/")) return await roomAPI(request, env, action.slice(5));
      if (action.startsWith("signal/")) return await signalAPI(request, env, action.slice(7));
      return fail("Not found", 404);
    } catch {
      return fail("Room service temporarily unavailable", 503);
    }
  },
};
