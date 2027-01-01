import {
  lead,
  horizon,
  rollbackWindow,
  protocol,
  buildId,
  reconcile,
  Timeline,
  type Packet,
  type Snapshot,
} from "../shared/transport";
import { create } from "../shared/sim";
import { standardRules, type Game, type MatchRules } from "../shared/api";
import { normalizeRules } from "../shared/sim";
import { ApiResponseError, readJsonResponse } from "./http";

export type Stats = Record<string, number>;
export type Profile = { takeover?: string; username: string; cpu: Stats; online: Stats };
export async function account(
  action = "me",
  data = {},
): Promise<Profile | null> {
  const res = await fetch("/api/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  return readJsonResponse<Profile | null>(res, "Account service");
}

export class Net {
  i = 0;
  names = ["", ""];
  connected = [false, false];
  ready = [false, false];
  playing = false;
  ids = [0, 1];
  stage = 0;
  bestOf: 1 | 3 | 5 = 3;
  ruleset: MatchRules = { ...standardRules };
  costumes = [0, 0];
  ping = 0;
  rollbackFrames = 0;
  private relayTimer = 0;
  private relayBusy = false;
  private relayAfter = 0;
  private lastRelay = 0;
  private relayTick = -1;
  // Checkpoint reconciliation prunes local prediction history. Keep recent
  // inputs separately until they have had time to reach the other mailbox.
  private relayInputs: Packet[] = [];
  get relaying() {
    return !this.peerHello && !this.versionMismatch && this.lastRelay > 0 &&
      performance.now() - this.lastRelay < 4000;
  }
  get directConnected() { return this.peerHello && !this.versionMismatch; }
  get linkConnected() {
    return !this.hosted || (!this.versionMismatch && (this.peerHello || this.relaying));
  }
  status = "Connecting…";
  private key = "";
  private sock?: WebSocket;
  private timer = 0;
  private nodeRetry = 0;
  private nodeRetryDelay = 600;
  private stopped = false;
  private history: Packet[] = [];
  private line?: Timeline;
  private seq = 0;
  private lastSync = 0;
  private cap = 0;
  private confirmed = false;
  private hosted = document.querySelector('meta[name="pace-runtime"]')?.getAttribute("content") === "worker";
  private polling = false;
  private pollAgain = false;
  private pollCursor = 0;
  private pollHandle = 0;
  private hostedHeartbeat = 0;
  private hostedConnecting = false;
  private hostedRetry = 0;
  private hostedRetryDelay = 500;
  private lobbyEpoch = 0;
  private selectSeq = 0;
  private selectQueue: Promise<void> = Promise.resolve();
  private selecting = false;
  private peerRetryDelay = 1200;
  private peerConnectTimer = 0;
  private peer?: RTCPeerConnection;
  private channel?: RTCDataChannel;
  private peerStarted = false;
  private peerHello = false;
  private versionMismatch = false;
  private peerHelloTimer = 0;
  private peerRetry = 0;
  private peerGrace = 0;
  private peerSession = "";
  private hostedMatch = 0;
  private finishSent = 0;
  private nextPing = 0;
  private lastPeerPong = 0;
  private peerResetCount = 0;
  private lastPeerReset = "none";
  private lastSignalError = "none";
  private peerState = "none";
  private iceState = "none";
  private signalState = "none";
  private iceGathering = "new";
  private candidateTypes = new Set<string>();
  private lastIceError = "none";
  private iceServers: RTCIceServer[] = [
    { urls: "stun:stun.cloudflare.com:3478" },
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:global.stun.twilio.com:3478" },
  ];
  private readonly onVisibility = () => {
    if (document.visibilityState !== "visible" || this.stopped) return;
    if (this.hosted) {
      void this.pollHosted();
      if (this.linkConnected) this.sendPeer({ type: "ping", at: performance.now() });
      if (this.playing && this.i === 0 && !this.peerStarted) void this.offerPeer();
    } else if (this.sock?.readyState === WebSocket.CLOSED && this.key) {
      this.connect();
    }
  };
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
    if (this.code) {
      try {
        const saved = JSON.parse(sessionStorage.getItem("pace-room") || "null");
        if (saved?.code === this.code && typeof saved.key === "string") this.key = saved.key;
      } catch {}
    }
    document.addEventListener("visibilitychange", this.onVisibility);
    this.connect();
  }
  private send(m: object) {
    if (this.sock?.readyState === WebSocket.OPEN)
      this.sock.send(JSON.stringify(m));
  }
  private connect() {
    if (this.stopped) return;
    if (this.hosted) {
      void this.connectHosted();
      return;
    }
    if (this.sock?.readyState === WebSocket.CONNECTING || this.sock?.readyState === WebSocket.OPEN) return;
    const ws = (this.sock = new WebSocket(
      (location.protocol === "https:" ? "wss://" : "ws://") +
        location.host +
        "/play",
    ));
    this.lastSync = performance.now();
    ws.onopen = () => {
      if (this.sock !== ws || this.stopped) return;
      this.nodeRetryDelay = 600;
      clearTimeout(this.nodeRetry);
      this.nodeRetry = 0;
      this.send({ type: "join", code: this.code, key: this.key, protocol,
        release: document.querySelector('meta[name="pace-release"]')?.getAttribute("content"),
      });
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
      let m: any;
      try {
        m = JSON.parse(e.data);
      } catch {
        this.status = "Game server sent an unreadable response. Reconnecting…";
        this.update();
        ws.close();
        return;
      }
      if (m.error) {
        this.status = m.error;
        this.close();
        this.update();
        return;
      }
      if (m.type === "pong") {
        const ms = performance.now() - m.at;
        this.ping = Math.round(this.ping ? 0.7 * this.ping + 0.3 * ms : ms);
      }
      if (m.type === "seat") {
        this.i = m.i;
        this.key = m.key;
        this.status = "";
        this.rememberRoom();
      }
      if (m.type === "lobby") {
        this.names = m.names;
        this.connected = m.connected;
        this.code = m.code;
        this.ready = m.ready;
        this.ids = m.ids;
        this.stage = m.stage;
        this.bestOf = m.bestOf || 3;
        this.ruleset = normalizeRules(m.ruleset);
        this.costumes = m.costumes || [0, 0];
        this.playing = !!m.playing;
        this.rememberRoom();
        if (!m.playing) this.line = undefined;
        this.update();
      }
      if (m.type === "sync") this.apply(m);
    };
    ws.onclose = () => {
      if (this.sock !== ws) return;
      clearInterval(this.timer);
      if (this.stopped) return;
      this.status = this.key ? "Reconnecting…" : "Connection failed";
      this.update();
      if (this.key && !this.nodeRetry) {
        const delay = this.nodeRetryDelay;
        this.nodeRetryDelay = Math.min(8000, Math.round(this.nodeRetryDelay * 1.7));
        this.nodeRetry = window.setTimeout(() => {
          this.nodeRetry = 0;
          this.connect();
        }, delay);
      }
    };
  }
  private rememberRoom() {
    if (!this.code || !this.key) return;
    try {
      sessionStorage.setItem("pace-room", JSON.stringify({ code: this.code, key: this.key }));
    } catch {}
  }
  private async hostedPost<T = any>(path: string, data: object): Promise<T> {
    const response = await fetch("/api/" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(8000),
    });
    return readJsonResponse<T>(response, "Room service");
  }
  private async connectHosted() {
    if (this.hostedConnecting || this.stopped) return;
    this.hostedConnecting = true;
    try {
      const state = await this.hostedPost<any>(this.code ? "room/join" : "room/create", {
        code: this.code,
        key: this.key,
      });
      if (this.stopped) return;
      this.i = state.i;
      this.key = state.key;
      this.code = state.code;
      this.hostedRetryDelay = 500;
      this.rememberRoom();
      this.status = "";
      clearInterval(this.relayTimer);
      this.relayTimer = window.setInterval(() => void this.exchangeRelay(), 100);
      this.applyHostedLobby(state);
      this.hostedRetry = 0;
      clearInterval(this.pollHandle);
      clearInterval(this.hostedHeartbeat);
      this.pollHandle = window.setInterval(() => void this.pollHosted(), 250);
      this.hostedHeartbeat = window.setInterval(() => this.peerHeartbeat(), 1000);
      void this.pollHosted();
    } catch (error) {
      if (this.stopped) return;
      this.status = error instanceof Error ? error.message : "Room service unavailable";
      this.update();
      if (!(error instanceof ApiResponseError && error.status === 404))
        this.scheduleHostedRetry();
    } finally {
      this.hostedConnecting = false;
    }
  }
  private scheduleHostedRetry() {
    if (this.stopped || this.hostedRetry) return;
    const delay = this.hostedRetryDelay;
    this.hostedRetryDelay = Math.min(8000, Math.round(this.hostedRetryDelay * 1.8));
    this.hostedRetry = window.setTimeout(() => {
      this.hostedRetry = 0;
      void this.connectHosted();
    }, delay);
  }
  private applyHostedLobby(m: any) {
    this.names = m.names;
    this.connected = m.connected;
    this.code = m.code;
    this.ready = m.ready;
    this.ids = m.ids;
    this.stage = m.stage;
    this.bestOf = m.bestOf || 3;
    this.ruleset = normalizeRules(m.ruleset);
    this.costumes = m.costumes || [0, 0];
    if (Array.isArray(m.iceServers) && m.iceServers.length)
      this.iceServers = m.iceServers;
    this.playing = !!m.started;
    if (m.started && m.match !== this.hostedMatch) {
      this.hostedMatch = m.match;
      // Only guests receive checkpoints. A host must advance from tick zero
      // without waiting for a snapshot of its own simulation.
      this.cap = this.i === 0 ? Infinity : 0;
      this.seq = Date.now() * 1000;
      this.relayAfter = performance.now() + 1200;
      this.lastRelay = 0;
      this.relayTick = -1;
      this.relayInputs = [];
      this.history = [];
      this.finishSent = 0;
      this.confirmed = false;
      // Both seats enter the same deterministic match from the room's
      // authoritative start snapshot. The host still owns simulation state;
      // the guest waits in-game for the first host checkpoint and then
      // reconciles. This avoids leaving seat 2 on character select while ICE
      // is still checking or recovering.
      this.line = new Timeline(
        create(m.ids[0], m.ids[1], false, m.stage, this.bestOf, this.costumes, undefined, {...this.ruleset,seed:Math.min(0x7fffffff,this.ruleset.seed+m.match-1)}),
        m.match,
      );
      if (this.i === 0) this.sendHostedSync();
    }
    this.update();
    if (m.started && m.connected.every(Boolean) && this.i === 0 && !this.peerStarted)
      void this.offerPeer();
  }
  private async pollHosted() {
    if (this.stopped || !this.key) return;
    if (this.polling) {
      this.pollAgain = true;
      return;
    }
    this.polling = true;
    const epoch = this.lobbyEpoch;
    try {
      const m = await this.hostedPost<any>("room/poll", {
        code: this.code,
        key: this.key,
        after: this.pollCursor,
      });
      if (this.stopped) return;
      this.lastSync = performance.now();
      if (!this.versionMismatch && !this.selecting) this.status = "";
      if (epoch === this.lobbyEpoch && !this.selecting) this.applyHostedLobby(m);
      for (const signal of m.signals || []) {
        this.pollCursor = Math.max(this.pollCursor, signal.id);
        if (signal.kind === "offer" && this.i === 1) void this.acceptOffer(signal);
        else if (signal.kind === "answer" && this.i === 0 && signal.session_id === this.peerSession)
          void this.acceptAnswer(signal);
      }
    } catch (error) {
      if (!this.stopped && !this.versionMismatch && (!this.line || !this.linkConnected)) {
        if (error instanceof ApiResponseError && error.status === 404) {
          clearInterval(this.pollHandle);
          this.status = "Room expired or closed. Return to the menu to start another.";
        } else {
          this.status = this.line ? "Room reconnecting…" : error instanceof Error ? error.message : "Room service unavailable";
        }
        this.update();
      }
    } finally {
      this.polling = false;
      if (this.pollAgain && !this.stopped) {
        this.pollAgain = false;
        void this.pollHosted();
      }
    }
  }
  // If ICE cannot connect, exchange the latest checkpoint and a rolling
  // input window over HTTPS. One in-flight request per seat, no backlog.
  private relayPost(t: Timeline) {
    return this.hostedPost("room/relay", {
      code: this.code, key: this.key, match: t.match, protocol, build: buildId,
      payload: this.i === 0 ? t.snapshot(1) : this.relayInputs,
    });
  }
  private async exchangeRelay() {
    const t = this.line;
    const start = performance.now();
    if (!t || this.stopped || this.confirmed || this.peerHello || this.versionMismatch ||
        this.relayBusy || start < this.relayAfter) return;
    this.relayBusy = true;
    try {
      const other = await this.relayPost(t);
      if (!other || this.stopped || this.peerHello || this.confirmed || this.versionMismatch ||
          this.line?.match !== t.match || other.match !== t.match) return;
      if (other.protocol !== protocol || other.build !== buildId) {
        this.versionMismatch = true;
        this.status = "Game version mismatch. Both players refresh.";
        this.update();
        return;
      }
      const now = performance.now();
      this.ping = Math.round(now - start);
      if (this.i === 1) {
        const snapshot: Snapshot = other.payload;
        if (snapshot.game.tick > this.relayTick) {
          this.apply(snapshot);
        }
      } else {
        for (const packet of other.payload as Packet[]) {
          if (packet.seq <= t.sequence[1]) continue;
          // A slow round trip can exceed the rollback window. Preserve
          // changes of held keys instead of discarding every late packet.
          if (packet.frame <= t.game.tick - rollbackWindow) {
            if (packet.mask === t.held[1]) continue;
            packet.frame = Math.max(t.game.tick + 1, t.committed[1] + 1);
          }
          t.enqueue(1, packet);
        }
      }
      this.lastRelay = now;
      this.status = "";
    } catch {
      // Keep the seat and retry on the next interval.
    } finally {
      this.relayBusy = false;
    }
  }
  private async signal(kind: "offer" | "answer", sessionId: string, description: RTCSessionDescriptionInit) {
    try {
      await this.hostedPost("signal/send", {
        code: this.code,
        key: this.key,
        kind,
        sessionId,
        payload: JSON.stringify(description),
      });
      this.lastSignalError = "none";
    } catch (error) {
      this.lastSignalError = error instanceof Error ? error.message : "signal request failed";
      throw error;
    }
  }
  private async offerPeer() {
    if (this.stopped || this.versionMismatch || !this.playing || this.i !== 0 || this.peerStarted || this.peerRetry || !this.connected.every(Boolean)) return;
    this.peerStarted = true;
    let activePeer: RTCPeerConnection | undefined;
    try {
      this.peerSession = crypto.randomUUID();
      const pc = (activePeer = this.makePeer());
      this.bindChannel(pc.createDataChannel("pace-game", { ordered: true }));
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await this.waitForIce(pc);
      if (this.stopped || this.peer !== pc) return;
      await this.signal("offer", this.peerSession, pc.localDescription!);
    } catch {
      if (activePeer && this.peer === activePeer) this.resetPeer(activePeer, "Direct link reconnecting…");
      else if (!activePeer && !this.peer) { this.peerStarted = false; this.schedulePeerRetry(); }
    }
  }
  private async acceptOffer(signal: any) {
    if (this.stopped || this.versionMismatch || signal.session_id === this.peerSession && this.peer) return;
    this.dropPeer();
    this.peerSession = signal.session_id;
    this.peerStarted = true;
    let activePeer: RTCPeerConnection | undefined;
    try {
      const pc = (activePeer = this.makePeer());
      pc.ondatachannel = (event) => { if (this.peer === pc) this.bindChannel(event.channel); };
      await pc.setRemoteDescription(JSON.parse(signal.payload));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await this.waitForIce(pc);
      if (this.stopped || this.peer !== pc) return;
      await this.signal("answer", this.peerSession, pc.localDescription!);
    } catch {
      if (activePeer && this.peer === activePeer && this.peerSession === signal.session_id) {
        this.peerStarted = false;
        this.resetPeer(activePeer, "Direct link reconnecting…");
      } else if (!activePeer && this.peerSession === signal.session_id) {
        this.peerStarted = false;
        this.status = this.relaying ? "" : "Direct link reconnecting…";
        this.update();
      }
    }
  }
  private async acceptAnswer(signal: any) {
    const peer = this.peer;
    if (!peer || signal.session_id !== this.peerSession) return;
    try {
      if (!peer.currentRemoteDescription) await peer.setRemoteDescription(JSON.parse(signal.payload));
    } catch {
      if (this.peer === peer) this.resetPeer(peer, "Direct link reconnecting…");
    }
  }
  private makePeer() {
    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    this.peer = pc;
    this.peerState = pc.connectionState;
    this.iceState = pc.iceConnectionState;
    this.iceGathering = pc.iceGatheringState;
    this.signalState = pc.signalingState;
    this.candidateTypes.clear();
    this.lastIceError = "none";
    clearTimeout(this.peerConnectTimer);
    this.peerConnectTimer = window.setTimeout(() => {
      if (this.peer === pc && pc.connectionState !== "connected")
        this.resetPeer(pc, "Direct link reconnecting…");
    }, 18000);
    pc.onconnectionstatechange = () => {
      if (this.peer !== pc) return;
      this.peerState = pc.connectionState;
      if (pc.connectionState === "connected") {
        clearTimeout(this.peerGrace);
        clearTimeout(this.peerConnectTimer);
        this.peerRetryDelay = 1200;
      } else if (pc.connectionState === "disconnected") {
        clearTimeout(this.peerGrace);
        this.peerGrace = window.setTimeout(() => {
          if (this.peer === pc && pc.connectionState === "disconnected")
            this.resetPeer(pc, "Peer connection lost. Reconnecting…");
        }, 4000);
      } else if (pc.connectionState === "failed") {
        this.resetPeer(pc, "Peer connection lost. Reconnecting…");
      }
    };
    pc.oniceconnectionstatechange = () => {
      if (this.peer !== pc) return;
      this.iceState = pc.iceConnectionState;
      if (pc.iceConnectionState === "failed")
        this.lastIceError = "ICE checks failed: no compatible route was nominated";
      this.update();
    };
    pc.onicegatheringstatechange = () => {
      if (this.peer === pc) {
        this.iceGathering = pc.iceGatheringState;
        this.update();
      }
    };
    pc.onicecandidate = (event) => {
      if (this.peer !== pc || !event.candidate?.candidate) return;
      const match = / typ (host|srflx|prflx|relay)(?: |$)/.exec(event.candidate.candidate);
      if (match) this.candidateTypes.add(match[1]);
    };
    pc.onicecandidateerror = (event) => {
      if (this.peer !== pc) return;
      const error = event as RTCPeerConnectionIceErrorEvent;
      this.lastIceError = `${error.errorCode} ${error.errorText || "candidate server error"}`;
      this.update();
    };
    pc.onsignalingstatechange = () => {
      if (this.peer === pc) this.signalState = pc.signalingState;
    };
    return pc;
  }
  async connectionReport() {
    const iceError = this.peerState === "connected" && this.lastIceError !== "none"
      ? `${this.lastIceError} (non-fatal; peer connection is established)`
      : this.lastIceError;
    const lines = [
      `Room ${this.code} · seat ${this.i + 1} · match ${this.hostedMatch}`,
      this.hosted
        ? `Peer ${this.peerState} · ICE ${this.iceState} · signaling ${this.signalState} · channel ${this.channel?.readyState ?? "none"}`
        : `Node WebSocket ${this.sock?.readyState ?? "none"} · last server message ${Math.max(0, Math.round(performance.now() - this.lastSync))} ms ago`,
      `Peer RTT ${this.ping || "—"} ms · last pong ${this.lastPeerPong ? `${Math.max(0, Math.round(performance.now() - this.lastPeerPong))} ms ago` : "never"} · resets ${this.peerResetCount} · last reset ${this.lastPeerReset}`,
      `ICE gathering ${this.iceGathering} · candidates ${[...this.candidateTypes].join(", ") || "none reported"} · last ICE error ${iceError}`,
      `Room API ${this.status || "ok"} · last poll ${Math.max(0, Math.round(performance.now() - this.lastSync))} ms ago · last signaling error ${this.lastSignalError}`,
      `Transport ${this.relaying ? "room relay" : this.hosted ? "WebRTC" : "WebSocket"}`,
      `Simulation tick ${this.game?.tick ?? "waiting"} · rollback ${this.rollbackFrames} frames · queued data ${this.channel?.bufferedAmount ?? 0} bytes`,
    ];
    if (this.peer) {
      try {
        const stats = await this.peer.getStats();
        const pair = [...stats.values()].find((report: any) =>
          report.type === "candidate-pair" && (report.selected || (report.nominated && report.state === "succeeded")),
        ) as any;
        if (pair) {
          const local = stats.get(pair.localCandidateId) as any;
          const remote = stats.get(pair.remoteCandidateId) as any;
          const candidate = (item: any) => item
            ? `${item.candidateType ?? "?"}/${item.protocol ?? "?"}${item.networkType ? `/${item.networkType}` : ""}`
            : "unknown";
          const rtcMs = typeof pair.currentRoundTripTime === "number"
            ? Math.round(pair.currentRoundTripTime * 1000)
            : "—";
          lines.push(`Selected ICE path ${candidate(local)} → ${candidate(remote)} · ICE RTT ${rtcMs} ms`);
        } else {
          const pairs = [...stats.values()]
            .filter((report: any) => report.type === "candidate-pair")
            .map((report: any) => `${report.state}${report.nominated ? "/nominated" : ""}`);
          lines.push(`No selected ICE path · candidate pairs ${pairs.slice(0, 6).join(", ") || "none"}`);
        }
      } catch {
        lines.push("Browser did not provide ICE candidate statistics");
      }
    } else if (this.hosted) lines.push("No active peer connection");
    return lines;
  }
  private peerHeartbeat() {
    if (this.channel?.readyState !== "open" || !this.linkConnected) return;
    const now = performance.now();
    if (this.lastPeerPong && now - this.lastPeerPong > 6000) {
      if (this.peer) this.resetPeer(this.peer, "Connection stalled. Reconnecting…");
      return;
    }
    this.sendPeer({ type: "ping", at: now });
  }
  private resetPeer(pc: RTCPeerConnection, message: string) {
    if (this.peer !== pc || this.stopped || this.versionMismatch) return;
    this.peerResetCount++;
    this.lastPeerReset = `${message} (${pc.connectionState}/${pc.iceConnectionState})`;
    clearTimeout(this.peerGrace);
    clearTimeout(this.peerConnectTimer);
    clearTimeout(this.peerHelloTimer);
    this.channel = undefined;
    this.peer = undefined;
    this.peerStarted = false;
    this.peerHello = false;
    this.peerState = "closed";
    this.iceState = "closed";
    this.signalState = "closed";
    this.lastPeerPong = 0;
    this.ping = 0;
    this.status = this.relaying ? "" : message;
    pc.onconnectionstatechange = null;
    pc.close();
    this.update();
    this.schedulePeerRetry();
  }
  private schedulePeerRetry() {
    if (this.stopped || this.versionMismatch || !this.playing || this.i !== 0 || this.peerRetry) return;
    const delay = this.peerRetryDelay;
    this.peerRetryDelay = Math.min(10000, Math.round(this.peerRetryDelay * 1.7));
    this.peerRetry = window.setTimeout(() => {
      this.peerRetry = 0;
      void this.offerPeer();
    }, delay);
  }
  private waitForIce(pc: RTCPeerConnection) {
    if (pc.iceGatheringState === "complete") return Promise.resolve();
    return new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(Error("ICE gathering timed out")), 8000);
      pc.addEventListener("icegatheringstatechange", () => {
        if (pc.iceGatheringState === "complete") {
          clearTimeout(timeout);
          resolve();
        }
      });
    });
  }
  private bindChannel(channel: RTCDataChannel) {
    this.channel = channel;
    this.peerHello = false;
    channel.onopen = () => {
      if (this.channel !== channel) return;
      if (!this.relaying) this.status = "Checking peer version…";
      this.update();
      this.sendPeer({ type: "hello", protocol, build: buildId });
      clearTimeout(this.peerHelloTimer);
      this.peerHelloTimer = window.setTimeout(() => {
        if (this.channel === channel && !this.peerHello) {
          if (this.peer && !this.versionMismatch) this.resetPeer(this.peer, "Retrying direct link…");
        }
      }, 7000);
    };
    channel.onclose = () => {
      if (this.channel !== channel) return;
      clearTimeout(this.peerHelloTimer);
      const peer = this.peer;
      if (peer) this.resetPeer(peer, "Peer connection lost. Reconnecting…");
      else {
        this.channel = undefined;
        this.peerStarted = false;
        this.status = "Peer connection lost. Reconnecting…";
        this.update();
      }
    };
    channel.onmessage = (event) => {
      let m: any;
      try { m = JSON.parse(event.data); } catch { return; }
      if (this.channel !== channel || this.versionMismatch) return;
      if (m.type === "hello" || m.type === "hello-ack") {
        if (m.type === "hello") this.sendPeer({ type: "hello-ack", protocol, build: buildId });
        if (m.protocol !== protocol || m.build !== buildId) {
          this.versionMismatch = true;
          this.peerStarted = true;
          this.status = `Game version mismatch (${String(m.build || m.protocol)}). Both players refresh.`;
          this.update();
          return;
        }
        if (this.peerHello) return;
        this.peerHello = true;
        this.lastRelay = 0;
        this.versionMismatch = false;
        clearTimeout(this.peerHelloTimer);
        this.lastPeerPong = performance.now();
        this.peerRetryDelay = 1200;
        this.status = "";
        this.update();
        if (this.i === 0) this.sendHostedSync();
        return;
      }
      if (!this.peerHello || this.versionMismatch) return;
      if (m.type === "ping") this.sendPeer({ type: "pong", at: m.at });
      else if (m.type === "pong") {
        const ms = performance.now() - m.at;
        this.lastPeerPong = performance.now();
        this.ping = Math.round(this.ping ? 0.7 * this.ping + 0.3 * ms : ms);
      } else if (m.type === "input" && this.i === 0 && this.line && m.match === this.line.match) {
        const before = this.line.rollbackCount;
        if (this.line.enqueue(1, m.packet) && this.line.rollbackCount !== before) this.sendHostedSync();
      } else if (m.type === "sync" && this.i === 1 && m.snapshot?.match === this.hostedMatch) this.apply(m.snapshot);
    };
  }
  private dropPeer() {
    const channel = this.channel;
    const peer = this.peer;
    clearTimeout(this.peerGrace);
    clearTimeout(this.peerRetry);
    clearTimeout(this.peerConnectTimer);
    clearTimeout(this.peerHelloTimer);
    this.channel = undefined;
    this.peer = undefined;
    this.peerState = "closed";
    this.iceState = "closed";
    this.signalState = "closed";
    this.lastPeerPong = 0;
    this.ping = 0;
    this.peerStarted = false;
    this.peerHello = false;
    if (peer) peer.onconnectionstatechange = null;
    channel?.close();
    peer?.close();
  }
  private sendPeer(m: object) {
    if (this.channel?.readyState !== "open") return;
    if (
      (m as { type?: string }).type !== "ping" &&
      (m as { type?: string }).type !== "pong" &&
      this.channel.bufferedAmount > 262144
    ) {
      if (this.peer) this.resetPeer(this.peer, "Connection congested. Reconnecting…");
      return;
    }
    try {
      this.channel.send(JSON.stringify(m));
    } catch {
      if (this.peer) this.resetPeer(this.peer, "Retrying direct link…");
    }
  }
  private sendHostedSync() {
    if (this.i === 0 && this.line && this.peerHello && this.channel?.readyState === "open")
      this.sendPeer({ type: "sync", snapshot: this.line.snapshot(1) });
  }
  private apply(s: Snapshot) {
    const fresh = this.line?.match !== s.match;
    const tick = s.game.tick;
    if (this.hosted) this.relayTick = tick;
    this.confirmed = s.game.phase === "over";
    this.rollbackFrames = s.lastRollback || 0;
    this.history = fresh ? [] : this.history.filter((p) => p.frame > tick);
    const desired = tick + lead + Math.min(6, Math.round(this.ping * 0.03));
    const old = this.game?.tick || 0;
    const target =
      fresh || old < desired - 2 || old > desired + 3 ? desired : old;
    this.cap = this.hosted && this.i === 0 ? Number.POSITIVE_INFINITY : tick + horizon;
    if (!fresh && s.game.events.length) this.events(s.game, target);
    this.line = reconcile(s, this.i, this.history, target);
    if (this.game?.phase === "over" && !this.confirmed) this.game.phase = "end";
    if (fresh || this.confirmed) this.update();
  }
  tick(mask: number) {
    if (this.hosted) {
      this.tickHosted(mask);
      return;
    }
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
  private tickHosted(mask: number) {
    const t = this.line;
    if (!t || !this.linkConnected || (!this.peerHello && !this.connected.every(Boolean)) || this.confirmed || t.game.tick >= this.cap) return;
    const p = { seq: ++this.seq, frame: t.game.tick + 1, mask };
    if (t.enqueue(this.i, p)) {
      if (this.i === 1) {
        this.history.push(p);
        this.relayInputs.push(p);
        if (this.relayInputs.length > 32) this.relayInputs.shift();
        if (this.peerHello) this.sendPeer({ type: "input", match: t.match, packet: p });
      }
    }
    t.advance();
    if (this.i === 0) {
      if (t.game.events.length) this.events(t.game, t.game.tick);
      if (t.game.phase === "over") {
        this.confirmed = true;
        this.sendHostedSync();
        if (this.finishSent !== t.match) {
          this.finishSent = t.match;
          void this.finishHosted(t);
        }
      } else if (t.game.tick % 3 === 0 || t.game.events.length) this.sendHostedSync();
    } else if (t.game.phase === "over") t.game.phase = "end";
  }
  private async finishHosted(t: Timeline) {
    // Publish the last frame before releasing the room for rematches.
    for (let attempt = 0; attempt < 4 && !this.stopped && this.line === t; attempt++) {
      try {
        if (!this.peerHello) await this.relayPost(t);
        await this.hostedPost("room/finish", { code: this.code, key: this.key, match: t.match });
        return;
      } catch {
        await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
      }
    }
  }
  select(id: number, ready: boolean, stage = this.stage, bestOf: 1 | 3 | 5 = this.bestOf, costume = this.costumes[this.i] || 0, ruleset: MatchRules = this.ruleset) {
    if (this.ready[this.i]) {
      ready = true;
      id = this.ids[this.i];
      costume = this.costumes[this.i];
    }
    this.ids[this.i] = id;
    this.costumes[this.i] = costume;
    this.stage = stage;
    this.bestOf = bestOf;
    this.ruleset = normalizeRules(ruleset);
    this.ready[this.i] = ready;
    if (this.hosted) {
      const request = ++this.selectSeq;
      const epoch = ++this.lobbyEpoch;
      this.selecting = true;
      this.update();
      this.selectQueue = this.selectQueue.then(async () => {
        // A rapid character/stage choice should send only the latest local
        // intent, and an older reply must never roll the lobby backwards.
        if (request !== this.selectSeq || this.stopped) return;
        try {
          const m = await this.hostedPost<any>("room/select", { code: this.code, key: this.key, id, ready, stage, bestOf, costume, ruleset:this.ruleset });
          if (request === this.selectSeq && epoch === this.lobbyEpoch && !this.stopped)
            this.applyHostedLobby(m);
        } catch (error) {
          if (request === this.selectSeq && !this.stopped) {
            this.selecting = false;
            this.status = error instanceof Error ? error.message : "Room service reconnecting…";
            this.update();
            void this.pollHosted();
          }
        } finally {
          if (request === this.selectSeq) this.selecting = false;
        }
      });
      return;
    }
    this.send({ type: "select", id, ready, stage, bestOf, costume, ruleset:this.ruleset });
  }
  close() {
    this.stopped = true;
    document.removeEventListener("visibilitychange", this.onVisibility);
    clearInterval(this.timer);
    clearInterval(this.relayTimer);
    clearInterval(this.pollHandle);
    clearInterval(this.hostedHeartbeat);
    clearTimeout(this.nodeRetry);
    clearTimeout(this.hostedRetry);
    clearTimeout(this.peerRetry);
    clearTimeout(this.peerGrace);
    try { sessionStorage.removeItem("pace-room"); } catch {}
    if (this.hosted) {
      this.dropPeer();
      void this.hostedPost("room/leave", { code: this.code, key: this.key }).catch(() => {});
      return;
    }
    this.send({ type: "leave" });
    this.sock?.close();
  }
}
