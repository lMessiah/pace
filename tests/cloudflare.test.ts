import test from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error Worker template is plain ESM with a build-time page marker.
import worker from "../cloudflare/worker.template.js";
import { LocalD1 } from "../cloudflare/local-d1";

const origin = "https://pace.test";
async function post(DB: LocalD1, path: string, value: object, url = origin, requestOrigin = origin, bindings: object = {}) {
  const response = await worker.fetch(new Request(url + path, {
    method: "POST",
    headers: { origin: requestOrigin, "content-type": "application/json" },
    body: JSON.stringify(value),
  }), { DB, ...bindings });
  return { status: response.status, body: await response.json() as any };
}

test("Worker room signaling supports two seats, ready/start, peer offer-answer and rematch", async () => {
  const DB = new LocalD1();
  const host = (await post(DB, "/api/room/create", {})).body;
  assert.equal(host.i, 0);
  assert.match(host.code, /^[A-HJ-NP-Z2-9]{6}$/);
  const guest = (await post(DB, "/api/room/join", { code: host.code, key: "" })).body;
  assert.equal(guest.i, 1);
  assert.deepEqual(guest.connected, [true, true]);

  const hostReady = (await post(DB, "/api/room/select", {
    code: host.code, key: host.key, id: 1, ready: true, stage: 14, bestOf: 5, costume: 2,
  })).body;
  assert.deepEqual(hostReady.ready, [true, false]);
  const started = (await post(DB, "/api/room/select", {
    code: host.code, key: host.key, id: 1, ready: true, stage: 14, bestOf: 5, costume: 2,
  })).body;
  assert.equal(started.started, false, "one seat cannot start a match alone");
  const guestReady = (await post(DB, "/api/room/select", {
    // Rules are visible to the guest before they can confirm Ready.
    code: host.code, key: guest.key, id: 8, ready: true, stage: 0, bestOf: 5, costume: 3,
    ruleset: started.ruleset,
  })).body;
  assert.equal(guestReady.started, true);
  assert.equal(guestReady.match, 1);
  assert.deepEqual(guestReady.ids, [1, 8]);
  assert.deepEqual(guestReady.costumes, [2, 3]);
  assert.equal(guestReady.bestOf, 5);
  assert.equal(guestReady.stage, 14, "host stage remains authoritative despite stale guest UI");

  await post(DB, "/api/signal/send", {
    code: host.code, key: host.key, kind: "offer", sessionId: "s1", payload: "offer-data",
  });
  const hostPoll = (await post(DB, "/api/room/poll", {
    code: host.code, key: host.key, after: 0,
  })).body;
  assert.equal(hostPoll.signals.length, 0, "senders never receive their own signal");
  const guestPoll = (await post(DB, "/api/room/poll", {
    code: guest.code, key: guest.key, after: 0,
  })).body;
  assert.equal(guestPoll.signals[0].kind, "offer");
  assert.equal(guestPoll.signals[0].payload, "offer-data");
  await post(DB, "/api/signal/send", {
    code: guest.code, key: guest.key, kind: "answer", sessionId: "s1", payload: "answer-data",
  });
  const answer = (await post(DB, "/api/room/poll", {
    code: host.code, key: host.key, after: 1,
  })).body.signals[0];
  assert.equal(answer.kind, "answer");
  await post(DB, "/api/signal/send", {
    code: host.code, key: host.key, kind: "offer", sessionId: "s2", payload: "new-offer",
  });
  const renewed = (await post(DB, "/api/room/poll", {
    code: guest.code, key: guest.key, after: guestPoll.signals[0].id,
  })).body.signals;
  assert.equal(renewed.length, 1, "guest receives the next offer after its last cursor");
  assert.equal(renewed[0].session_id, "s2");
  assert.equal(renewed[0].payload, "new-offer");

  // A late answer from the previous generation arrives after a newer offer.
  // It must not replace the offer before the guest polls it.
  await post(DB, "/api/signal/send", {
    code: host.code, key: host.key, kind: "offer", sessionId: "s3", payload: "newest-offer",
  });
  await post(DB, "/api/signal/send", {
    code: guest.code, key: guest.key, kind: "answer", sessionId: "s2", payload: "delayed-answer",
  });
  const delayed = (await post(DB, "/api/room/poll", {
    code: guest.code, key: guest.key, after: renewed[0].id,
  })).body.signals;
  assert.equal(delayed.find((signal: any) => signal.kind === "offer")?.session_id, "s3");
  assert.equal(delayed.some((signal: any) => signal.session_id === "s2" && signal.kind === "answer"), false,
    "a client never receives its own delayed answer");
  assert.equal((await post(DB, "/api/signal/send", {
    code: guest.code, key: guest.key, kind: "offer", sessionId: "spoof", payload: "bad",
  })).status, 403, "only the host may originate offers");
  assert.equal((await post(DB, "/api/signal/send", {
    code: host.code, key: host.key, kind: "answer", sessionId: "spoof", payload: "bad",
  })).status, 403, "only the guest may send answers");

  const relay = (key: string, match: number, payload: unknown) =>
    post(DB, "/api/room/relay", { code: host.code, key, match, protocol:19, build:"test", payload });
  const inputs = [{seq:1, frame:9, mask:2}];
  const checkpoint = {match:1, game:{tick:4,p:[{},{}]}, pending:[[],[]], held:[0,0]};
  assert.equal((await relay("x".repeat(32),1,inputs)).status,404);
  assert.equal((await relay(guest.key,1,checkpoint)).status,400);
  assert.equal((await relay(host.key,1,inputs)).status,400);
  assert.equal((await relay(guest.key,1,inputs)).body,null);
  assert.deepEqual((await relay(host.key,1,checkpoint)).body.payload, inputs);
  const reply = (await relay(guest.key,1,inputs)).body;
  assert.deepEqual(reply.payload,checkpoint);
  assert.ok(!JSON.stringify(reply).includes(host.key));
  assert.equal((await post(DB, "/api/room/finish", {
    code: host.code, key: host.key, match: 1,
  })).body.ok, true);
  await post(DB, "/api/room/select", { code: host.code, key: host.key, id: 1, ready: true, stage: 14, bestOf: 5, costume: 2 });
  const rematch = (await post(DB, "/api/room/select", {
    code: guest.code, key: guest.key, id: 6, ready: true, stage: 14, bestOf: 5, costume: 3,
  })).body;
  assert.equal(rematch.match, 2);
  assert.equal(rematch.started, true);
  assert.equal(rematch.stage, 14);
  assert.equal((await relay(host.key,1,checkpoint)).status,409);
  assert.equal((await relay(guest.key,2,inputs)).body,null);
});

test("Special Characters permits Karasu and Hibiki and keeps ordinary room setup synchronized",async()=>{
  const DB=new LocalD1(), host=(await post(DB,"/api/room/create",{})).body;
  const guest=(await post(DB,"/api/room/join",{code:host.code,key:""})).body;
  const challenge={cheats:{special:true},preset:"standard",hp:[100,100],timer:5400,bestOf:3,shield:true,airShield:true,aerialJumps:true,airDashing:true,damage:1,knockback:1,randomFighters:false,randomStage:false,seed:77};
  const lobby=(await post(DB,"/api/room/select",{code:host.code,key:host.key,id:1,ready:false,stage:0,bestOf:3,costume:0,ruleset:challenge})).body;
  assert.equal(lobby.ruleset.preset,"standard");
  await post(DB,"/api/room/select",{code:host.code,key:host.key,id:9,ready:true,stage:0,bestOf:3,costume:1,ruleset:challenge});
  const started=(await post(DB,"/api/room/select",{code:guest.code,key:guest.key,id:13,ready:true,stage:0,bestOf:3,costume:2,ruleset:challenge})).body;
  assert.equal(started.started,true);assert.deepEqual(started.ids,[9,13]);assert.equal(started.ruleset.preset,"standard");
});

test("Worker rejects cross-origin and invalid room input", async () => {
  const DB = new LocalD1();
  const denied = await post(DB, "/api/room/create", {}, origin, "https://other.test");
  assert.equal(denied.status, 403);
  const bad = await post(DB, "/api/room/join", { code: "nope", key: "" });
  assert.equal(bad.status, 400);
});

test("Worker persists normalized rules, clears stale readiness, and validates all nine fighters",async()=>{
  const DB=new LocalD1(), host=(await post(DB,"/api/room/create",{})).body, guest=(await post(DB,"/api/room/join",{code:host.code,key:""})).body;
  const oneCut={preset:"one-cut",hp:[1,1],timer:5400,bestOf:3,shield:true,airShield:true,aerialJumps:true,airDashing:true,damage:1,knockback:1,randomFighters:false,randomStage:false,seed:9};
  const changed=(await post(DB,"/api/room/select",{code:host.code,key:host.key,id:8,ready:true,stage:3,bestOf:3,costume:2,ruleset:oneCut})).body;
  assert.equal(changed.ruleset.preset,"one-cut");assert.deepEqual(changed.ready,[true,false]);assert.equal(changed.ids[0],8);
  const stale=(await post(DB,"/api/room/select",{code:host.code,key:guest.key,id:7,ready:true,stage:0,bestOf:3,costume:1,ruleset:{preset:"standard",hp:[100,100],timer:5400,bestOf:3,shield:true,airShield:true,aerialJumps:true,airDashing:true,damage:1,knockback:1,randomFighters:false,randomStage:false,seed:1}})).body;
  assert.equal(stale.started,false);assert.deepEqual(stale.ready,[true,false]);
  const joined=(await post(DB,"/api/room/select",{code:host.code,key:guest.key,id:7,ready:true,stage:0,bestOf:3,costume:1,ruleset:oneCut})).body;
  assert.equal(joined.started,true);assert.equal(joined.ruleset.hp[0],1);assert.deepEqual(joined.ids,[8,7]);
});

test("Worker passes optional TURN ICE servers to both private-room seats", async () => {
  const DB = new LocalD1();
  const configured = JSON.stringify([
    { urls: "stun:stun.example.test:3478" },
    { urls: "turns:turn.example.test:5349", username: "short-lived", credential: "secret" },
  ]);
  const host = (await post(DB, "/api/room/create", {}, origin, origin, { PACE_ICE_SERVERS: configured })).body;
  assert.deepEqual(host.iceServers, JSON.parse(configured));
  const guest = (await post(DB, "/api/room/join", { code: host.code, key: "" }, origin, origin, { PACE_ICE_SERVERS: configured })).body;
  assert.deepEqual(guest.iceServers, JSON.parse(configured));
});

test("Worker keeps a ready guest locked through a mode change", async () => {
  const DB = new LocalD1();
  const host = (await post(DB, "/api/room/create", {})).body;
  const guest = (await post(DB, "/api/room/join", {code: host.code, key: ""})).body;
  const selection = {code: host.code, key: guest.key, id: 2, ready: true, stage: 0, bestOf: 3, costume: 1};
  await post(DB, "/api/room/select", selection);
  await post(DB, "/api/room/select", {...selection, ready:false, id:4});
  const changed = (await post(DB, "/api/room/select", {
    ...selection, key:host.key, ready:false, stage:3, ruleset:{...guest.ruleset, preset:"endurance", hp:[300,300]}
  })).body;
  assert.deepEqual(changed.ready, [false,true]);
  assert.equal(changed.ids[1], 2);
  assert.equal(changed.ruleset.preset, "endurance");
});

test("only the testing host shares cheat rules with guests", async () => {
  const testing = "https://pace-terrace-duel.homelessalex.chatgpt.site";
  for (const url of [testing,origin]) {
    const DB=new LocalD1();
    const host=(await post(DB,"/api/room/create",{},url,url)).body;
    const cheats={permanent:true,gravity:.45,jumps:true,vampire:true,glass:true,turbo:true,combo:3.25};
    const pick={code:host.code,key:host.key,id:7,stage:0,bestOf:3,costume:0,ready:false,ruleset:{cheats}};
    await post(DB,"/api/room/select",pick,url,url);
    const guest=(await post(DB,"/api/room/join",{code:host.code,key:""},url,url)).body;
    assert.deepEqual(guest.ruleset.cheats,url===testing?cheats:undefined);
  }
});

test("Special Characters is public while other cheats stay restricted", async () => {
  const DB = new LocalD1();
  const host = (await post(DB,"/api/room/create",{})).body;
  const guest = (await post(DB,"/api/room/join",{code:host.code,key:""})).body;
  const pick = {code:host.code,key:host.key,id:12,stage:0,bestOf:3,costume:0,ready:false,
    ruleset:{cheats:{special:true, turbo:true, stretch:4}}};
  const lobby = (await post(DB,"/api/room/select",pick)).body;
  assert.equal(lobby.ruleset.cheats.special,true);
  assert.equal(lobby.ruleset.cheats.turbo,false);
  assert.equal(lobby.ruleset.cheats.stretch,undefined);
  const ready = (await post(DB,"/api/room/select",{...pick,key:guest.key,id:9,ready:true})).body;
  assert.deepEqual(ready.ids,[12,9]);
  assert.deepEqual(ready.ready,[false,true]);
  const reset = (await post(DB,"/api/room/select",{...pick,id:1,ruleset:{}})).body;
  assert.deepEqual(reset.ids,[1,0]);
  assert.deepEqual(reset.ready,[false,false]);
});

test("Fairy and Hibiki require Special Characters and reset when disabled", async () => {
  const DB = new LocalD1();
  const host = (await post(DB,"/api/room/create",{})).body;
  const guest = (await post(DB,"/api/room/join",{code:host.code,key:""})).body;
  for (const id of [12, 13]) {
    const pick = {code:host.code,key:host.key,id,stage:0,bestOf:3,costume:0,ready:false,ruleset:{}};
    const select = (data: typeof pick) => post(DB,"/api/room/select",data);
    assert.equal((await select(pick)).status,400);
    const enabled = {...pick,ruleset:{cheats:{special:true}}};
    await select(enabled);
    const guestPick = {...enabled,key:guest.key,ready:true};
    assert.deepEqual((await select(guestPick)).body.ids,[id,id]);
    const reset = (await select({...pick,id:1})).body;
    assert.deepEqual(reset.ids,[1,0]);
    assert.deepEqual(reset.ready,[false,false]);
    assert.equal((await select(guestPick)).status,400);
  }
});
