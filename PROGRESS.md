# Pace
0. Empty workspace, Node 22.22.1, Chromium available. Use TypeScript, Vite, ws and node:sqlite.
Plan: shared combat and tests, canvas art, CPU/training and interface, rooms/accounts, browser QA and balance runs, tuning, packaging.
Resume with npm install && npm run dev. Verify with npm test && npm run build.

1–5. Shared engine, art, CPU, menu, training implemented. 6–7. Rooms and accounts wired. QA started. First seeded run showed very poor guard and mash behavior. Fix CPU before tuning. Next run npm run balance, npm run build, npm run test:browser against npm run dev. Remaining packaging and docs.

8–9. Combat, latency, account restart and live room tests passed. Browser suite passed with cached Chromium after isolating it from other memory-heavy work. Rechecked screenshots. Five 2,304-match batches, final results in docs/RESULTS.md. Updated simultaneous inputs, CPU spacing, bow speed, spear commitment and HUD cache. Six transparent atlases exported.
10. Native build, deployment files and guides in place. Final browser regression adds a frame-stepped three-hit check. Resume with npm run build && npm test then PLAYWRIGHT_CHROMIUM_EXECUTABLE=/home/nick/.cache/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell npm run test:browser. Run tests sequentially on this host. Docker unavailable. No public deployment.

Final verification. npm run build passed. npm test passed 25/25. The Chromium suite passed with 60.8 fps in the short training sample. Frame advance verified a three-hit 26 HP combo. Captured missed multi-tick effects and corrected fighter draw order. Inspected the revised triple image. Remaining verification and follow-up are in docs/KNOWN_ISSUES.md. Start locally with npm start, or npm run dev for edits.
