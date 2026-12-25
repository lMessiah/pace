# Private matches

Run `npm run dev` and open http://127.0.0.1:5173 in two independent browser profiles. Play Online creates a room or joins by its six-character code. Use separate accounts or guests. Both seats must ready up. A rematch increments the match number and clears inputs.

## Timing

The server owns each Game. A shared monotonic scheduler runs 60 updates per second with at most 100 ms of catch-up after stalls. WebSocket /play accepts JSON join, select, leave, ping and input messages. For each match, clients send increasing sequence numbers, absolute simulation frames and eight-bit held key masks. An accepted input commits its frame and all earlier frames. Already simulated, duplicate, malformed and more than 16 frames ahead inputs are discarded. Missing frames repeat the previous held mask. Both seats resolve in one shared step. The server never accepts client positions, resources or match outcomes.

Clients play ahead by eight frames, estimating snapshot age from half the smoothed ping. Local response is predicted immediately. Every three ticks and on events, a complete server snapshot resets the client state. Clients replay recent local history and pending inputs up to the predicted frame using the same Timeline. Opponent predictions hold the latest known buttons. Future opponent inputs are disclosed only through frames already committed by the recipient. Match completion requires authoritative confirmation.

This is bounded client resimulation with fixed server input delay. There is no retroactive server rollback. Clank winners depend on fresh presses by frame, with neutral same-frame ties. Jitter, unequal snapshot arrival, asymmetric routes and late presses can still affect what each player sees. Prediction corrections may be visible, especially on high latency cross-ups. Above the prediction horizon a stall can swallow quick taps. This protocol targets friendly private rooms. It cannot certify reaction times or prevent automation.

## Lifetime and persistence

A lost socket pauses play for up to 15 seconds after detection. In-memory random reconnect credentials and the original account identity restore the seat within the same tab. Closing the room deliberately, refreshing without credentials or losing the server forfeits continuity. Expired seats abort the match without stats and return the survivor to selection. Idle rooms expire after 15 minutes. Rooms live in one process. Multi-instance deployment requires routing both seats to the same worker.

Optional accounts use Argon2id, SQLite schema version 1, opaque random session tokens stored as digests, HttpOnly SameSite Strict cookies and server-side expiry after 14 days. Use HTTPS with NODE_ENV=production and exact ORIGIN. API calls require same-origin JSON POST. Fixed-window limits cover HTTP and upgrades. TRUST_PROXY=1 expects a trusted loopback proxy overwriting X-Real-IP and X-Forwarded-For. Keep SQLite and backups outside dist and never expose the development server publicly. Online stats are recorded from the server at match end. CPU totals are submitted by the local client, separately stored and inherently unverified.

## Verification

Run `npm test`. tests/network.test.ts injects ordered packet delays at 0, 40, 80, 120 and 180 ms modeled RTT plus up to a frame of jitter against a zero-delay opponent. It checks same-frame and one-frame-offset clanks and eventual predicted state convergence. These are simulation tests, not browser WAN benchmarks. An ephemeral localhost server also exercises 24 room creation, resume, removal and rejected rejoin cycles.
