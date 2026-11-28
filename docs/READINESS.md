# Readiness — 28 November 2026

Durable shared state, atomic settlement, OAuth state protection, modal focus management and frontend dependency migrations are implemented. Status remains beta pending external validation.

## Changes

- Production socket commands and clock ticks use a shared MongoDB transaction coordinator. Matchmaking, matches, tournament brackets and player ownership survive backend replacement. State and outbox effects commit before client updates.
- Settlement writes both users and the Game record atomically. A unique liveMatchId prevents duplicate settlement. Failed commands roll back and can be retried from durable state.
- OAuth state uses a browser-bound HttpOnly SameSite=Lax cookie plus an expiring single-use database record. Wrong-browser and replayed callbacks are rejected. Automatic account linking based only on email is removed.
- The game-result dialog sets and traps focus, makes surrounding UI inert, closes with Escape and restores focus. Return destinations use shared validation and regression tests.
- React Router 7.18.7 replaces version 6. CRA/react-scripts and Jest are replaced by Vite/Vitest. Existing REACT_APP environment variable names and client/build output remain supported.
- CI includes database integration tests, a short socket load run and full dependency audits.

See [deployment requirements and operating limits](DEPLOYMENT.md). MongoDB transactions are mandatory; the coordinator is deliberately serialized and bounded, not a high-capacity sharded architecture.

## Current verification — SOX workspace

The original repository at `/Users/aadigorasia/Projects/Code/Websites and Apps/SuperTicTacToeWebsite` is outside this session's writable roots and remains unchanged. The implementation is in `/Users/aadigorasia/Documents/ChatGPT/SOX/SuperTicTacToeWebsite`, based on original commit `1834a52f19924a0fabf2fa2f6e2d6afc02e4eec0` and the previously prepared fix working tree.

- Frontend: all 14 tests passed; Vite production build passed. A bundle-size warning remains (main JavaScript about 536 kB before gzip).
- Backend: 47 of 51 tests passed, including the new tournament reservation/queue regressions. The remaining four failed with `listen EPERM` when opening local HTTP/WebSocket ports; they remain unverified in this environment.
- Replica-set integration was attempted but blocked by the same listening-port restriction. The load harness requires those ports, so no fresh soak result is claimed.
- Both fresh npm audits failed because registry.npmjs.org could not resolve. Current complete vulnerability totals are unknown.
- Verified the upstream redirect advisory identifies versions >=7.18.0 as patched; the lockfile uses React Router 7.18.7. The SSR advisory excludes Declarative Mode, which this app uses.
- Tournament entrants are now reserved between rounds; ordinary matchmaking is cancelled on tournament entry. This prevents an unrelated game from blocking final creation and rolling back semifinal settlement.

Earlier artifacts contain passing replica-set integration and short local load results. Those results predate the additional fixes in this workspace and are historical evidence, not validation of this exact revision. No fresh provider/device/manual browser validation occurred in this session.

Sources:
- https://github.com/remix-run/react-router/security/advisories/GHSA-wrjc-x8rr-h8h6
- https://github.com/remix-run/react-router/security/advisories/GHSA-337j-9hxr-rhxg

## Follow-up recovery fixes

- Reconnecting at the 1,000-presence limit replaces the old connection before admission checks. Both queue types are rebound to the new socket.
- Expired offline connections remove their queued entries before capacity checks. Short outages preserve queues; unfinished matches and their player ownership are retained.
- Tournament startup selects only connected entrants. Offline entrants keep their queue position until reconnecting or expiring. Reconnection and periodic ticks retry startup.
- When match or bracket capacity is full, the tournament queue waits without rejecting unrelated reconnections or consuming entrants.
- New game player reads use the active transaction, sequentially, so a tournament final sees ratings updated by semifinal settlement.

Validation of this follow-up: all 24 tests in `GameManager.test.js`, `Readiness.test.js`, `TournamentManager.test.js`, and `livePresence.test.js` passed, including eight new regressions. `git diff --check` passed. The full 51-test result above predates this follow-up; database/socket integration remains blocked and is not represented by the helper tests.

## Still requires external evidence

1. Hosted staging load and a multi-hour soak with agreed latency/error budgets, database failover and load-balancer transport affinity.
2. Real Google/Facebook success, denial, expiry and callback-configuration testing with registered test accounts.
3. Actual iOS Safari, VoiceOver, touch, background/resume, contrast/zoom and manual accessibility testing. DOM focus tests are not accessibility certification.
4. Human playtesting and rating calibration with recorded games across skill bands and uncertainty estimates. Bot labels remain estimates, and engine review remains bounded search.
