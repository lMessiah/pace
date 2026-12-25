import {
  lead,
  reconcile,
  type Packet,
  type Snapshot,
  type Timeline,
} from "../shared/transport";
import type { Game } from "../shared/api";

export type Stats = Record<string, number>;
export type Profile = { username: string; cpu: Stats; online: Stats };
export async function account(
  action = "me",
  data = {},
): Promise<Profile | null> {
  const res = await fetch("/api/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw Error(json.error || "Request failed");
  return json;
}

export class Net {
  i = 0;
  names = ["", ""];
  connected = [false, false];
  ready = [false, false];
  ids = [0, 1];
  ping = 0;
  status = "Connecting…";
  private key = "";
  private sock?: WebSocket;
  private timer = 0;
  private stopped = false;
  private history: Packet[] = [];
  private line?: Timeline;
  private seq = 0;
  private lastSync = 0;
  private cap = 0;
  private confirmed = false;
  get game(): Game | null {
    return this.line?.game || null;
  }
  constructor(
    public code: string,
    private update: () => void,
    private events: (g: Game, tick: number) => void,
  ) {
    if (code && !/^[A-Z2-9]{6}$/.test(code)) {
      this.code = "";
      this.status = "Enter a six-character room code";
      return;
    }
    this.connect();
  }
  private send(m: object) {
    if (this.sock?.readyState === WebSocket.OPEN)
      this.sock.send(JSON.stringify(m));
  }
  private connect() {
    if (this.stopped) return;
    const ws = (this.sock = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") +
        location.host +
        "/play",
    ));
    this.lastSync = performance.now();
    ws.onopen = () => {
      this.send({ type: "join", code: this.code, key: this.key });
      const sample = () => {
        if (performance.now() - this.lastSync > 6000) ws.close();
        else this.send({ type: "ping", at: performance.now() });
      };
      sample();
      this.timer = window.setInterval(sample, 1000);
    };
    ws.onmessage = (e) => {
      if (this.stopped) return;
      this.lastSync = performance.now();
      const m = JSON.parse(e.data);
      if (m.error) {
        this.status = m.error;
        this.close();
        this.update();
      }
      if (m.type === "pong") {
        const ms = performance.now() - m.at;
        this.ping = Math.round(this.ping ? 0.7 * this.ping + 0.3 * ms : ms);
      }
      if (m.type === "seat") {
        this.i = m.i;
        this.key = m.key;
        this.status = "";
      }
      if (m.type === "lobby") {
        this.names = m.names;
        this.connected = m.connected;
        this.code = m.code;
        this.ready = m.ready;
        this.ids = m.ids;
        if (!m.playing) this.line = undefined;
        this.update();
      }
      if (m.type === "sync") this.apply(m);
    };
    ws.onclose = () => {
      clearInterval(this.timer);
      if (this.stopped) return;
      this.status = this.key ? "Reconnecting…" : "Connection failed";
      this.update();
      if (this.key) setTimeout(() => this.connect(), 600);
    };
  }
  private apply(s: Snapshot) {
    const fresh = this.line?.match !== s.match;
    const tick = s.game.tick;
    this.confirmed = s.game.phase === "over";
    this.history = fresh ? [] : this.history.filter((p) => p.frame > tick);
    const desired = tick + lead + Math.min(6, Math.round(this.ping * 0.03));
    const old = this.game?.tick || 0;
    const target =
      fresh || old < desired - 2 || old > desired + 3 ? desired : old;
    this.cap = tick + 16;
    if (!fresh && s.game.events.length) this.events(s.game, target);
    this.line = reconcile(s, this.i, this.history, target);
    if (this.game?.phase === "over" && !this.confirmed) this.game.phase = "end";
    if (fresh || this.confirmed) this.update();
  }
  tick(mask: number) {
    const t = this.line;
    if (
      !t ||
      this.status ||
      !this.connected.every(Boolean) ||
      this.confirmed ||
      t.game.tick >= this.cap
    )
      return;
    const p = { seq: ++this.seq, frame: t.game.tick + 1, mask };
    if (t.enqueue(this.i, p)) {
      this.history.push(p);
      this.send({ type: "input", match: t.match, ...p });
    }
    t.advance();
    if (t.game.phase === "over") t.game.phase = "end";
  }
  select(id: number, ready: boolean) {
    this.send({ type: "select", id, ready });
  }
  close() {
    this.stopped = true;
    clearInterval(this.timer);
    this.send({ type: "leave" });
    this.sock?.close();
  }
}
