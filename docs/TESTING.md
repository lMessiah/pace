# Testing Pace

Run the deterministic suite and production build with Node 22.22+:

```sh
npm ci
npm test
npm run build
```

`tests/network.test.ts` creates a local server; environments that deny loopback binds need local test-server permission. Browser QA uses the installed Playwright Chromium when available:

```sh
npx playwright install chromium
npm run test:browser
```

## Coverage

- `tests/combat.test.ts`: all nine modifiers, shared movement, jumps, dashes, sword poses and sweeps, sweetspots, shield, hitstun, DI, tech and match transitions.
- `tests/rulesets.test.ts`: preset defaults, Standard behavior, custom bounds, deterministic random setup, sudden death and King of the Hill.
- `tests/dojo.test.ts`: 23 pre-boss challenges, final-trial gating, category distribution, Zen Garden stage exclusion, and a real sword collision for The Needle.
- `tests/tutorial.test.ts`: 15 combo lessons, true-combo graders, DI variants, SHFFL, spacing, shield and tech objectives.
- `tests/cloudflare.test.ts`: two D1-backed room seats, signaling/rematch, all nine fighter IDs, stored rules, stale-ready rejection and optional ICE config.
- `tests/network.test.ts`: prediction/reconciliation under 0, 40, 80, 120 and 180 ms simulated RTT plus jitter, input validation, rollback, custom rules agreement and room reconnect/cleanup.
- `tests/accounts.test.ts`: password/session lifecycle and legacy database migration.
- `tests/browser.ts`: local browser flows against a production build, including the locked Grandmaster card and special ruleset selector. It does not certify every Dojo medal, every character/stage matchup or cross-region WAN.

## Visual inspection

Capture the actual UI using Playwright and inspect the resulting PNG, not just the accessibility snapshot. Relevant current screenshots are recorded in the update progress note. For combat geometry, enable Training's hitbox display: it shows body hurt circles, shield, previous/current sword poses, sweep, contact region and launch direction.

Check selection at 1366×768 and wide desktop, confirm all nine portraits and school emblems, open Schools & Fighters, and inspect Custom rules. In the Dojo, check the Zen Garden, Tengu card, challenge objective and completion screen. Play movement and aerial sequences in motion; a still image cannot establish responsiveness.

`npm run balance` is a deterministic bot smoke test only. It is not a substitute for human playtests. Network simulations are local deterministic model tests, not real internet measurements.

## Latest Gale and shield-punish verification

- `npm test`: 106/106 passed. Focused cases measure Gale's 51.3-unit vertical apex, 25f hitstun / 4f hitstop, and buffered 4f landing plant; they measure a forward-slash shield punish window of 9f baseline, 12f against Iwa, and 10f when Aki attacks.
- `npm run build:worker`: passed; Worker entry is 212,657 bytes.
- `npm run test:browser`: passed with 71 matching authoritative snapshots between two clients, account/settings, reconnect/rematch, CPU/training and viewport flows; headless FPS sample: 60.9. The protocol 12 / build v38 handshake was exercised.
- Rendered and inspected `docs/screens/gale-force.png` and `docs/screens/gale-plant.png` through the game renderer. The former shows the rising emerald spiral; the latter shows Kaze's planted hand pose.

The 24 Dojo objectives have definitions and event-driven graders, but the complete set has not been played to completion individually. See `docs/KNOWN_ISSUES.md` for other limits.

## Gale Shield input window — 2026-12-28

- Widened the post-dash Shield input window to 7 simulation frames.
- Focused combat tests verify activation on frame 7 and ordinary guard behavior on frame 8.
- `npm test`: 111/111 passed. Worker build passed (216,441-byte entry).
- An isolated Chromium How to Play smoke passed and showed the updated cue (`docs/screens/gale-seven-frame-how-to.png`). The full Playwright flow crashed twice in the later stage-selection sequence; the game's boundary test passed and the browser page smoke succeeded.
- Published ChatGPT Site version 47 at the existing Pace URL; both existing invited viewers remain allowed.

## Gale platform drop-through regression — 2026-12-28

- Reproduced the freeze: Kaze retained a `drop` platform index after the temporary Gale platform was removed. The next physics tick dereferenced the missing platform. Down also had no immediate transition out of the planted state.
- A fresh Down from Gale's temporary platform now starts a one-way drop on that input frame. Physics clears any stale platform index before collision checks.
- `npm test`: 109/109 passed. Worker build passed; entry size 215,587 bytes.
- Playwright browser regression passed with 72 matching authoritative snapshots, account/settings/reconnect/match/rematch/training/CPU/viewport coverage, and a 60.9 FPS headless sample.
- Captured and inspected `docs/screens/gale-platform-drop.png`.
- Online protocol/build: 16 / `pace-2026-12-28-v42`.

## Gale input order and airborne fall hold — 2026-12-28

- The v46 release accepted Shield at dash start or during the first 3 dash frames. The current Gale Shield input window section below records the 7-frame update and boundary tests.
- Airborne Kaze stays at a fixed height through the bash animation. The whiff path resumes gravity; the hit path waits to create its temporary platform until the animation finishes. A hit-confirmed cancel still creates the platform before the buffered jump/attack is processed.
- Shield's exit lock remains active through Gale's full animation, so holding the activation key cannot interrupt it by entering guard midway.
- `npm test`: 111/111 passed, including immediate drop-through, delayed platform creation, whiff fall recovery, and a buffered jump cancel after hitstop.
- Worker build passed (216,441-byte entry).
- Playwright passed with 71 matching authoritative snapshots, account/settings/reconnect/match/rematch/training/CPU/viewport coverage, and a 60.6 FPS headless sample. One earlier attempt transiently timed out in the existing shield-jump tutorial; the full rerun passed.
- Inspected `docs/screens/gale-air-hold.png` and `docs/screens/gale-platform-drop.png`.
- Published ChatGPT Site version 46 at the existing Pace URL; both existing invited viewers remain allowed.

## Gale shoulder and air platform pass — 2026-12-28

- `npm test`: 107/107 passed. Focused combat checks verify the expanded 7-unit-radius swept shoulder reaches an airborne target, grounded Gale contact stops horizontal motion, the air platform is a real platform and is removed after Kaze jumps away, and a cloned snapshot produces identical platform state through hitstop and plant frames.
- `npm run build:worker`: passed after the simulation and render updates; Worker entry is 214,777 bytes.
- `npm run test:browser`: passed with 75 matching authoritative snapshots, account/settings/reconnect/rematch paths, and a 60.7 FPS sample. The test used the new protocol 13 / v39 handshake.
- Captured and inspected `docs/screens/gale-active.png` (active wind ribbons, normal sprite palette) and `docs/screens/gale-air-platform.png` (air hit platform under Kaze). The platform is visible at game scale without hiding the fighters.

## Airborne Gale reconnect-state crash — 2026-12-28

- Queried recent production Worker logs; no matching server exception was present. A focused regression reproduced the risky client state by deleting `galePlatforms` from an airborne Kaze hit snapshot, then confirmed `step()` normalizes it and creates the platform without throwing.
- `npm test`: 108/108 passed. `npm run build:worker`: passed; Worker entry is 214,830 bytes.
- `npm run test:browser`: passed with 74 matching authoritative snapshots, reconnect/rematch and viewport coverage, and 60.7 FPS. This exercised protocol 14 / build v40.

## Gale Force input and plant update — 2026-12-28

- `npm test`: passed 108/108. Added checks for Shield + dash activation, Attack + dash remaining ordinary, the shield-held double-tap chord, aerial activation, zero-charge normal dash, the still 14f plant pose, and same-frame armor/hit resolution.
- `npm run build:worker`: passed; Worker entry 215,365 bytes.
- `npm run visuals`: captured the Gale scenes with the installed Chromium. Inspected `docs/screens/gale-active.png` and `docs/screens/gale-plant.png`; Kaze's silhouette renders fully emerald during the bash and planted pose.
- Playwright browser regression: passed with 71 matching authoritative snapshots, account/settings/reconnect/match/rematch and viewport checks; 60.6 FPS sample.
- Published ChatGPT Site version 43 at the existing Pace URL. The two existing invited viewers were preserved.
- Online protocol/build: 15 / `pace-2026-12-28-v41` so tabs with the former Gale input cannot start mismatched matches.

The Grandmaster update adds tests for the boss's once-composed stats, uniform Rei-tip strength, Gale activation, gated final Dojo challenge, unlock persistence predicate, `challenge-master` rules normalization and the Worker room invariant requiring exactly one Karasu seat. Visuals for the portrait, night entrance and low-health aura are saved as `docs/screens/karasu-portrait.png`, `docs/screens/grandmaster-entrance.png` and `docs/screens/grandmaster-aura.png` after `npm run visuals`.

- Online protocol/build: 17 / `pace-2026-12-28-v43`.
- D1 update: apply `drizzle/0003_master_seat.sql` after the existing room migrations before deployment.

## Grandmaster verification — 2026-12-28

- Full deterministic suite passed: 116/116 tests. This includes nine-fighter hitstun recovery, the boss's composed stats, fixed Dojo challenge unlock predicate, special ruleset validation, combo coaching accounting, and Worker-backed room rules.
- `npx tsc --noEmit` and `npm run build` passed. `npm run visuals` captured the redesigned Karasu portrait, intro, and low-health aura. I inspected those frames and increased aura readability and night-scene contrast afterward.
- Browser QA did not complete cleanly on this host. Chromium 1248's renderer crashed during two-client stage selection; the installed full Chromium 1148 instead timed out on the existing Down-tilt-on-shield tutorial interaction. Do not treat either run as a passing end-to-end browser result.
- The site deployment still needs Worker packaging plus its ordered D1 migration. Browser-based final-medal completion, live hosted-room boss play, and real-device visual/game-feel checks remain unverified.

## Grandmaster difficulty and unlimited Kaze Gale — 2026-12-28

- Added seeded tests for the boss's single HP-independent policy, deterministic black-platform placement, player exclusion from boss platforms, and the Zen/Courtyard layout. `tests/grandmaster.test.ts`, `tests/dojo.test.ts`, and `tests/combat.test.ts` passed.
- Full `npm test` passed 119/119, including live local room/account tests and five RTT/jitter simulations.
- `npx tsc --noEmit`, `npm run build:worker`, and `git diff --check` passed.
- The local screenshot generator could not launch Chromium in this sandbox (`sandbox_host_linux.cc` returned `Operation not permitted`). A hosted browser visit reached the Site sign-in redirect and stopped on its security challenge (403). Fresh captures were not produced; the updated source defines `docs/screens/grandmaster-entrance.png`, `docs/screens/grandmaster-aura.png`, and `docs/screens/kaze-gale-infinite.png` for the next successful visual run.
- Online protocol/build is 18 / `pace-2026-12-28-v44`; this keeps peers with the older Game snapshot schema from silently joining.

## Grandmaster teleport and combo stamp — 2026-12-29

- Protocol/build is 19 / `pace-2026-12-29-v45` because boss teleport state and combo-finish events are now synchronized Game state.
- `tests/grandmaster.test.ts` verifies deterministic same-seed simulation, the 30-tick vanish interval, all four seeded route classes, no owner-only platform creation, and the stamp event's attacker, combo count and world position.
- Full suite: 119/119 passed with local loopback permission. `npx tsc --noEmit`, `npm run build:worker`, and `git diff --check` passed.
- `npm run visuals` could not launch because the Playwright Chromium 1260 executable is not installed; no screenshot inspection is claimed for this pass.

- Site version 51 deployed successfully to the current private audience at `https://pace-terrace-duel.homelessalex.chatgpt.site`.
