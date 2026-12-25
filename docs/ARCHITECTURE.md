# Architecture

The browser reads physical key codes and combines the held keys with any short presses since the last tick. Slot selection stays in the client. A single byte represents simultaneous directions, sprint, guard and attacks. Focus loss and menus clear held keys. Local simulation pauses while a dialog is open. Online time continues.

## Data flow

1. shared/api.ts defines the input bits, fighter and match data. shared/sim.ts constructs independent state with create and mutates it with step. No clocks, devices, network or graphics are imported. The whole game is serializable. Distances use rounded hundredths, timers use whole ticks. Game events belong to one tick.
2. shared/cpu.ts returns an input policy with a private seeded generator and an observation queue. Local mode asks it for player two input before either input reaches step. Training can replace it with a stationary, shielding or periodically attacking dummy.
3. client/main.ts owns menus, preferences and a 60 Hz accumulator driven by the display callback. At high refresh rates multiple draws can share a game tick. Catch-up is limited to 125 ms after a tab stall. Paused training can execute exactly one tick. For rooms, client/net.ts reconciles checkpoints using shared/transport.ts. See [network design](MULTIPLAYER.md).
4. client/art.ts draws a cached landscape, animated fighters, projectiles, brief events and a cached HUD into a 480×270 canvas. CSS nearest-neighbor scaling fits the screen. Elapsed animation time only drives cosmetic motion. Sprite export is optional.
5. server/index.ts runs Express, the private WebSocket room service and the authoritative fixed-rate loop. Vite middleware runs only with --dev. server/db.ts creates schema version 1 via PRAGMA user_version, manages sessions and accumulates results. Future migrations should check the old version and advance it inside a transaction. Preserve numeric fighter IDs.

## Modifications

Edit rules, moves and roster in shared/sim.ts, keeping frame tables and tests aligned. See [combat](COMBAT.md) for adding actions and [art notes](ADDING_CHARACTERS.md) for changing sprites, animation and terrain. Keep both server and client on the same build when changing simulation or transport.

For CPU changes, start with the delay array in shared/cpu.ts. Easy through Expert observe the opponent 21, 14, 9 and 6 ticks late. The precision check affects hesitation and execution. Self state drives combo links and bow release. Recent attack and guard samples influence dash and hook decisions. The default style is Balanced. The balance harness exercises eight variations. Preserve legal input masks and copy moving projectile data before queuing observations. Change the seed for reproducible variation.
