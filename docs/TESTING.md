# Verification

Use Node 22.22+ with npm. Run these sequentially, especially on memory-constrained servers.

    npm ci
    npm run build
    npm test
    npx playwright install chromium
    npm run test:browser
    npm run balance
    npm run sprites

Set PLAYWRIGHT_CHROMIUM_EXECUTABLE to a local Chromium executable to use an existing installation. No graphics desktop is required. The Playwright suite starts its own built server on 127.0.0.1:5179 with an in-memory database. Leave that port free. PACE_URL targets an existing test instance and creates a test account there. Do not point it at production.

## Coverage

- tests/combat.test.ts exercises startup and guard advantage, priorities, arrows, catches, cancels, shield penalty, wall tech, dashes, clank outcomes, rounds, simultaneous inputs and a seeded 30,000-frame invariant test.
- tests/accounts.test.ts uses a temporary database and a restarted server to check registration, duplicate rejection, origin checks, session cookies, logout, login, health and retained character and damage statistics.
- tests/network.test.ts checks validation, pending input visibility, latency and jitter convergence and 24 live private room lifecycles. [Transport details](MULTIPLAYER.md).
- tests/browser.ts runs two separate Chromium contexts, joins via URL, disconnects a socket, reconnects, plays through online and CPU matches, requests rematches and checks profile totals. It exercises key rebinding, persistent preferences, all fighter cards, training dummy settings, keyboard inputs, pause, frame advance, healing and reset. The combo check uses real key bindings plus frame advance and asserts 26 damage and three hits. Screenshots are saved in docs/screens for review. The one-second animation frame sample reports browser callback cadence, which varies with host load.
- tools/balance.ts plays complete seeded matches through the shared engine. See [measurements](RESULTS.md). Elapsed harness time is machine dependent.

## Hands-on checks

Use Controls to find bindings. In training, select a shielding dummy and advance into sword distance. After a block the readout should show −8f from the attacker's perspective. Spear should show +0f. Hook should throw. Reset and set the dummy to repeat bow with infinite arrows. Use frame advance to start the hook roughly ten ticks before an incoming arrow reaches you. Check for the +1 and no HP loss. Turn off infinite arrows to test ammunition conservation.

In two tabs or two browsers, test opposite directions, a simultaneous sword clank and fresh attack after the flash. Verify tied responses separate. Try mirror colors and switching fighters after a rematch. On a real network compare both players' views during cross-ups and arrow catches. These last subjective checks benefit from two human players.

Review title at 390×844, 1366×768, 1440×900, 1920×1080 and 2560×1080. Confirm the floor remains visible, the desktop keyboard notice appears on mobile, and menu and HUD labels fit. Inspect training, triple, stats, room and victory screenshots. Playwright runs here used a cached Chromium headless shell with GPU disabled. An early concurrent run crashed under memory pressure. Sequential runs completed.
