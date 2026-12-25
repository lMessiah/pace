# Operating Pace

Use Node 22.22 or later on Linux, with npm. From the project root run `npm ci && npm run build && npm start`. This serves the built files, account API and WebSocket on one origin. Verify with `curl -fsS http://127.0.0.1:5173/health`. Node may print an experimental SQLite warning. Set HOST, PORT, DB_PATH in the environment. The default database is data/pace.db. Startup creates the schema automatically and uses WAL. Keep data outside dist. Use a single application process with a persistent writable filesystem.

For private access from a second computer, use `ssh -L 5173:127.0.0.1:5173 nick@YOUR_HOST`, then open http://127.0.0.1:5173 on that computer. Each remote player can forward the same port locally. For trusted LAN guest testing only, run `HOST=0.0.0.0 npm start` and open http://LAN-IP:5173. Plain HTTP does not protect passwords. Never publish Vite.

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
