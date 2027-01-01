# Pace

Pace is an original pixel-art sword platform fighter about movement, sword placement, shielding, combos and directional influence. Nine fighters form three schools; they share the same core moveset and each has one strength and one trade-off. Choose one of four costume palettes with **V** in fighter select.

![Pace title screen](docs/screens/title.png)

## Run

Requires Node.js 22.22+ and npm.

```sh
npm install
npm run dev
```

Open http://127.0.0.1:5173. For the built single-origin server:

```sh
npm run build
npm start
```

Or run `docker compose up --build -d`. The Compose database persists in its named volume. See [deployment and backups](docs/DEPLOYMENT.md).

For a dedicated LAN host, run `npm run build && npm run start:lan`. Pace prints the host's LAN URL; both players open that URL on devices connected to the same network. Docker users can run `BIND_ADDRESS=0.0.0.0 docker compose up --build -d`.

Private online rooms are available on the hosted ChatGPT Site and locally. The Site uses D1-backed rooms, direct WebRTC gameplay and an automatic HTTPS fallback. See [multiplayer notes](docs/MULTIPLAYER.md) for its peer-authority and NAT limits. The local Node server provides server-authoritative rollback plus SQLite accounts and stats. For a private remote Node session, forward port 5173 over SSH on both players' computers: `ssh -L 5173:127.0.0.1:5173 nick@YOUR_HOST`, then open the local URL. See deployment notes for a trusted LAN or HTTPS proxy setup. Do not expose the development server.

## Controls

| Key | Action |
|---|---|
| Left / Right | Move, face, double tap to dash |
| Up | Aim up |
| Down | Crouch, fastfall after apex, drop through a platform |
| Z | Jump; release during the six-frame squat for short hop, hold through takeoff for full hop |
| X | Slash; direction chooses the move |
| Shift | Hold shield; tap near a wall during knockback to tech |
| Escape | Pause or menu |

Change key bindings in Settings; Up and Jump can share one physical key. Training adds reset, heal, pause and one-frame advance controls in its compact tools panel. Keyboard is required for play.

Matches can be best of one, three or five. Standard stays at 100 HP, 90 seconds and best of three. CPU and private online matches also offer One Cut, Blitz, Endurance, Iron Duel, Mirror, King of the Hill, Classic, Random Duel and bounded custom rules. Non-Standard CPU/online matches do not affect standard statistics.

Tutorial and the 26-objective Dojo use Karasu Tengu for concise coaching. Dojo fixed challenges award Gold; CPU duels award medals by difficulty. Progress is saved locally for guests. Training remains an unrestricted sandbox. Settings > Schools & Fighters lists exact character differences and the shared baseline.

## Version 1.8.0

Face Hibiki in **Borrowed Time**, the penultimate Dojo trial. Each hit adds half a slow stack. Forward, up and down tilts add a full stack and grant 1.5× hitstun. Launch speed starts at 82% for a half stack and drops to 65%, 50% and 35% at each full stack until recovery. Steer during hitstop to take advantage of stronger DI. Press Attack while shielding to counter. The first 10 frames catch a strike and freeze the attacker for 46 frames. A missed counter takes 34 frames in total.

Fairy can still float with Down then Up in the air. Accounts with cheats can add a double tap or hold of Jump in Settings. Enable Special Characters to play as Karasu, Hibiki or Fairy.

Standard match stats now track damage-free wins, rounds won with 5 HP or less, 6+ and 10+ hit combos and successful time counters. These totals start with new results.

Cloudflare deployments need the new `drizzle/0006_hibiki_seat.sql` migration before accepting Hibiki online.

## Project guides

- [Schools, Dojo, and rulesets](docs/THREE_SCHOOLS.md) · [combat and movement](docs/COMBAT.md) · [frame data](docs/FRAME_DATA.md)
- [Stage layouts](docs/STAGES.md)
- [Architecture](docs/ARCHITECTURE.md) · [private multiplayer](docs/MULTIPLAYER.md)
- [Balance measurements](docs/RESULTS.md) · [balance notes](docs/BALANCE.md)
- [Testing](docs/TESTING.md) · [adding fighters and stages](docs/ADDING_CHARACTERS.md)
- [Deployment](docs/DEPLOYMENT.md) · [known limitations](docs/KNOWN_ISSUES.md)

## Verify

```sh
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run balance
```

The browser suite uses a locally installed Chromium. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` if the browser is installed at a non-default path. Check [current progress](PROGRESS.md) for the latest verification record.
