# Operating Pace

## Hosted ChatGPT Site

The private Site is built as a Cloudflare Worker from `cloudflare/worker.template.js`; `.openai/hosting.json` declares the D1 binding `DB`. The Worker serves the client and handles room creation, room codes, seats, readiness, stages, reconnects and ephemeral offer/answer signaling. D1 room data expires after 15 minutes. After signaling, the two browsers exchange gameplay over WebRTC DataChannel and run the shared deterministic simulation with bounded rollback checkpoints.

The Site is already configured for the existing custom audience. Updating its code does not change viewer access. To prepare another Worker artifact locally, run `npm ci`, then `npm run build:worker`; the deployable module is `dist/server/index.js`. For an actual Site deployment, use the Sites source workflow and native save/deploy tools rather than Wrangler, which would create a different Cloudflare project.

For an existing D1 room database that has not received the roster migrations, apply `drizzle/0001_roster_match_options.sql`, `drizzle/0002_school_rulesets.sql`, `drizzle/0003_master_seat.sql`, `drizzle/0004_match_relay.sql`, then `drizzle/0005_fairy_seat.sql`, once each and in order, before publishing the matching Worker build. Migration 0001 adds costume/best-of room fields; 0002 adds synchronized rules and expands accepted fighter IDs to 0–8; 0003 permits stored ID 9 for the noncompetitive Challenge the Master mode. Migration 0004 adds a nullable relay payload to each seat. Migration 0005 permits Fairy in online rooms and preserves existing relay data. Worker validation still rejects ID 9 under Standard rules. For a Wrangler-managed D1 database run `npx wrangler d1 execute DB_NAME --remote --file=drizzle/0001_roster_match_options.sql`, then repeat with `0002_school_rulesets.sql` followed by `0003_master_seat.sql`, `0004_match_relay.sql` and `0005_fairy_seat.sql`. For a ChatGPT Site, use its bound-D1 migration workflow before publishing Worker code. Do not apply a migration twice. Back up the database first.

Hosted multiplayer accepts optional TURN ICE servers through a Worker binding named `PACE_ICE_SERVERS`. Set it to a JSON array, for example `[ {"urls":"turns:turn.example.net:5349","username":"<ephemeral username>","credential":"<ephemeral credential>"} ]`, using credentials from a managed TURN provider. Use short-lived credentials and never commit them to this repository. When direct negotiation fails, the HTTPS room relay works independently of TURN. ChatGPT Site deployments may not expose custom secret bindings; in that case, deploy the same Worker source to a Cloudflare Worker where the binding can be set. Seat 0 is the simulation authority in this hosted mode, so a malicious host can falsify outcomes. Hosted account registration and persistent statistics are not ported. Use the local Node deployment for server-verified online results, accounts and persistent stats.

## Local Node server

Use Node 22.22 or later on Linux, with npm. From the project root run `npm ci && npm run build && npm start`. This serves the built files, account API and WebSocket on one origin. Verify with `curl -fsS http://127.0.0.1:5173/health`. Node may print an experimental SQLite warning. Set HOST, PORT, DB_PATH in the environment. The default database is data/pace.db. Startup creates the schema automatically and uses WAL. Keep data outside dist. Use a single application process with a persistent writable filesystem.

## LAN host

On the computer that will host the match, install dependencies and build once:

    npm ci
    npm run build
    npm run start:lan

`start:lan` detects a private IPv4 address (10/8, 172.16/12 or 192.168/16), binds only that interface and prints its URL, usually `http://192.168.x.x:5173`. Both players open the same printed URL from devices on the same trusted Wi-Fi or wired LAN. The server handles accounts and WebSocket rooms on that one origin; no separate game server process is needed. Stop it with Ctrl+C. Rooms and accounts live on the host computer in `data/pace.db`.

If the host has multiple private network adapters, select the desired one with `HOST=192.168.1.20 npm run start:lan`. This also works when the private adapter is not auto-detected. Pace stops with an actionable message if it finds no private address instead of binding a public interface by default.

For a LAN development session with hot reload, use `npm run dev:lan`; this is for development only. In Docker, publish to the host's specific LAN address with `BIND_ADDRESS=192.168.1.20 docker compose up --build -d`, replacing the example address with the host's actual address. Open `http://192.168.1.20:5173`; the port defaults to 5173. The default Compose binding remains loopback-only unless explicitly changed.

The LAN commands do not configure router port forwarding. Keep the host on a network you trust and allow the selected port through the host's local firewall if needed. Plain HTTP does not protect passwords, so use guest play on an untrusted LAN. Never publish Vite.

For private access from a second computer outside the LAN, use `ssh -L 5173:127.0.0.1:5173 nick@YOUR_HOST`, then open http://127.0.0.1:5173 on that computer. Each remote player can forward the same port locally.

## Container

Run `docker compose up --build -d` then `docker compose logs pace`. Compose binds loopback and stores SQLite in the pace-data named volume. `docker compose down` retains it. Compose reads .env, plain npm scripts use exported variables. In Compose, PORT is the host port. Default HTTP mode enables local testing of built assets without a TLS proxy.

## HTTPS

Use a domain you control and obtain a TLS certificate from your provider. Replace the domain and certificate paths in docs/nginx.conf. Have the administrator install that server block, test with `nginx -t` and reload Nginx. Preserve the upgrade headers for /play. Set NODE_ENV=production and ORIGIN=https://pace.example.org (exact public origin without trailing slash) and restart the app. For native Node with a trusted loopback proxy overwriting forwarded headers, also set TRUST_PROXY=1. Example invocation after the build follows.

    NODE_ENV=production ORIGIN=https://pace.example.org TRUST_PROXY=1 npm start

For Compose set NODE_ENV and ORIGIN in .env and recreate the container. Bridge traffic shares the proxy rate limit. Apply per-client rate limits at the outer proxy in that configuration. Only expose HTTPS and the redirect. Verify health, secure session cookies and a private match through the proxy. Use a process supervisor for native deployments. Restarting disconnects active games.

## Backup and restore

Restrict backups to administrators. They contain account hashes and session records. For native SQLite use the SQLite CLI online backup command from the project root.

    umask 077
    sqlite3 data/pace.db ".backup 'pace-backup.db'"
    sqlite3 pace-backup.db 'PRAGMA integrity_check'

Expect ok. To restore, stop Pace, move the current data directory including WAL and SHM aside, recreate data with the original owner, copy the verified backup to data/pace.db, then restart. Invalidate restored sessions with `sqlite3 data/pace.db 'DELETE FROM sessions'` before restarting.

For Docker stop writes and copy the complete database directory including sidecars.

    docker compose stop pace
    mkdir -m 700 pace-backup
    docker compose cp pace:/app/data/. ./pace-backup/
    docker compose start pace

Restore into an empty replacement volume, retaining the old volume for recovery. With the new container created and stopped, use `docker compose cp ./pace-backup/. pace:/app/data/` then `docker compose run --rm --user root pace chown -R node:node /app/data` and start it. Test restored login and statistics privately before routing traffic.
