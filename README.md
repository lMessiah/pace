# Pace

A two-player pixel fighting game on a flat sunset terrace. Win two rounds. Manage three arrows, catch incoming shots, and press a fresh attack after a weapon clash.

![Title screen](docs/screens/title.png)

## Start

Use Node 22.22+ and npm on Linux.

    npm install
    npm run dev

Open http://127.0.0.1:5173 on a desktop. Choose Play CPU, a fighter and Start match. For two players, choose Play Online, create a private room and share the invite. Both players choose a fighter and ready up. Guests can play every mode. Accounts save separate CPU and online totals.

From a second machine run `ssh -L 5173:127.0.0.1:5173 nick@YOUR_HOST` and open the same local URL. See [deployment](docs/DEPLOYMENT.md) for private LAN access, HTTPS, proxy configuration and backups.

## Controls

| Key | Action |
|---|---|
| A / D | Walk, double tap to dash through |
| W | Hold to sprint |
| S | Guard, cancel a draw or tap before wall impact |
| N | Slash, tap again after contact to chain up to three |
| M | Spear thrust |
| Comma | Hook a defender or intercept an arrow |
| Period | Hold to charge, release to fire |
| 1–5 or wheel | Select sword, spear, hook, bow or shield |
| Space | Use selection |
| Escape | Menu, local pause |
| T / R / H | Training tools, position reset, heal |
| P / F | Training pause, advance one frame |

Change physical keys in Controls. Settings includes reduced motion, hotbar and fullscreen. Spear controls open ground. A blocked sword leaves the defender eight frames ahead. If weapons lock, the next fresh attack wins. [Combat guide](docs/COMBAT.md) and [frame tables](docs/FRAME_DATA.md).

## Build and verify

    npm run build
    npm start

Or use `docker compose up --build -d`. The built app serves the site and game on one origin. Keep data/ persistent.

    npm test
    npx playwright install chromium
    npm run test:browser
    npm run balance
    npm run sprites

Browser tests use the current build in dist and a temporary server. See [testing](docs/TESTING.md), [balance](docs/BALANCE.md), [architecture](docs/ARCHITECTURE.md), [multiplayer](docs/MULTIPLAYER.md), [adding fighters](docs/ADDING_CHARACTERS.md) and [known issues](docs/KNOWN_ISSUES.md).
