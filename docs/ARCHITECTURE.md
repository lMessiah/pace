# Architecture

## Runtime shape

`shared/api.ts`, `shared/sim.ts`, `shared/geometry.ts` and `shared/stage.ts` define the platform-fighter protocol, deterministic 60 Hz simulation, sword poses and collisions, and stage geometry. The simulation has no browser, renderer, wall-clock or network imports. State is plain serializable data and actions arrive as simultaneous input bitmasks.

`client/main.ts` owns keyboard mapping, menus, local CPU matches, preferences, tutorial/Dojo orchestration, training and the render loop. A fixed accumulator decouples simulation ticks from display refresh. `client/dojo.ts` scores actual event/state outcomes; `client/tutorial.ts` sets lesson conditions and grades simulation events. `client/art.ts`, `client/fighters.ts`, `client/scenery.ts` and `client/pixel.ts` render low-resolution pixel art with nearest-neighbor scaling. The blade pose comes from `shared/geometry.ts` for both drawing and combat.

`shared/cpu.ts` produces legal delayed input policies for the local opponent. It reasons from observed state, spacing, recovery, platform positions and style profile. CPU results are local and unverified by the server.

`server/index.ts` serves the production client, account API and WebSocket rooms on one origin. Each online match has one authoritative shared simulation. `client/net.ts` predicts locally and reconciles serialized checkpoints using `shared/transport.ts`; pending local inputs are replayed after a correction. The shared `Timeline` stores a bounded eight-frame history and can rewind/re-simulate a late input. Rooms remain process-local in the Node adapter.

## Cloudflare Site runtime

`cloudflare/worker.template.js` is the server entry point for the ChatGPT Site build. It serves the bundled Vite page and handles private-room creation, seats, ready state, fighter/costume/stage selection, synchronized `MatchRules`, reconnect tokens and short-lived WebRTC offer/answer signaling. The Site binds D1 as `DB`; schemas and upgrades are in `drizzle/0000_pace_rooms.sql` and numbered migrations.

After negotiation, both browsers exchange a protocol/build hello before gameplay packets are accepted. A stale browser bundle is reported explicitly instead of silently combining different simulations. Gameplay then travels directly between browsers. Seat 0 runs the same shared 60 Hz `Timeline` and sends authoritative checkpoints to seat 1. This keeps the hosted game playable without a continuously running Node process, but makes this mode peer-authoritative: the host browser is not a trusted server. The local Node deployment remains server-authoritative and retains SQLite accounts and online statistics.

This Site implementation avoids Durable Objects because the current Sites hosting manifest provides D1 but no DO binding. D1 is used for lobby/signaling persistence, not per-tick simulation. A later Cloudflare deployment outside Sites can replace the Worker room coordinator with one Durable Object per room without changing `shared/sim.ts`, `shared/transport.ts` or the gameplay protocol. Hosted account and match-stat persistence still needs a Worker-compatible account adapter and migration.

`server/db.ts` uses SQLite schema version 2. First upgrade from schema 1 transactionally archives retired Iteration 1 stats and maps compatible totals into new records. Existing users and sessions survive the migration; obsolete fighter and weapon counters remain available in `stats_v1`.

The shared roster has nine persistent IDs. `fighterConfig` is the single source for the three school identity and one strength/weakness per fighter. `Game.ruleset` carries named/custom rules and RNG seed through `structuredClone`, prediction history and server checkpoints; it is never inferred from display state. Node rooms share the host-approved config in lobby state. The hosted Worker stores a normalized JSON copy in D1, and both clients construct the same seeded match snapshot after ready.

## Editing

- Change tuning, moves, fighter sweet spots or combat state transitions in `shared/sim.ts`.
- Change blade pose, body hurt circles, swept hit geometry or shield coverage in `shared/geometry.ts`.
- Change stage layouts and moving-platform trajectories in `shared/stage.ts`.
- Change artwork in `client/fighters.ts`, `client/scenery.ts` and `client/art.ts`.
- Change CPU selection in `shared/cpu.ts`.
- Keep `docs/FRAME_DATA.md`, automated tests and the generated `docs/RESULTS.md` aligned with mechanics changes.

See [combat notes](COMBAT.md), [fighter and art workflow](ADDING_CHARACTERS.md) and [multiplayer protocol](MULTIPLAYER.md) before changing shared state or input fields.

## Grandmaster identity and special room rules

Karasu uses simulation ID 9 while the standard fighter configuration and account-stat indices remain 0–8. `fighterStats(9)` composes his effective traits from `fighterConfig`, `schoolPassives` and `kazeGaleForce` once; normal random fighter selection deliberately uses only the nine-fighter `roster`. `Game.zenNight` affects only scenery. His Gale charges, move state, teleport phase, route, destination, next teleport tick and seeded sequence are ordinary serialized Game/Fighter fields and therefore participate in replay/rollback snapshots. Kaze has unlimited Gale; Karasu retains the five-charge rule.

`challenge-master` is a noncompetitive match ruleset. Node and Worker room selection accepts ID 9 only for that preset and starts only with one Karasu seat and one ordinary seat. D1 migration 0003 widens the storage check, while the Worker enforces this runtime rule. The Standard ruleset and public character select remain nine fighters.
