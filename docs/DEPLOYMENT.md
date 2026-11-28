# Durable multiplayer deployment

This update requires a MongoDB replica set or mongos with transactions. Standalone MongoDB is rejected at startup. All backend processes must share MONGO_URI, JWT_SECRET and synchronized clocks. Never fall back to process-memory persistence.

Drain old matches before a coordinated cutover. The previous release cannot participate in the durable protocol, and its in-memory matches cannot be imported retroactively. Do not mix old and new backend versions.

Use Node 22.12 or later. Run `npm ci --prefix server` and `npm ci --prefix client`. Start with `npm start --prefix server`; verify `/ready`. Build the frontend with `npm run build --prefix client` and publish client/build. Vercel should use client as project root and the included vercel.json. The build is now Vite; tests use Vitest.

Keep REACT_APP_API_URL and REACT_APP_SOCKET_URL set to the backend origin at build time. Set FRONTEND_URL and OAUTH_REDIRECT_BASE_URL to the actual HTTPS origins. Register `/api/auth/google/callback` and `/api/auth/facebook/callback` with the providers. Browser-binding cookies are Secure in production. Existing email accounts are no longer silently linked to another OAuth provider; users must use their existing sign-in method.

WebSockets can connect to either backend. If polling fallback is enabled behind a load balancer, configure sticky sessions for each Engine.IO connection. The database coordinator does not replace transport affinity.

## Design limits

The coordinator serializes commands through one MongoDB world document. State, player ownership, result settlement and an ordered event outbox commit together. This supports multiple backend processes but does not promise unlimited horizontal capacity. Network event delivery is at least once; reconnect/rejoin or requestGameState retrieves current state. Clocks charge elapsed wall time during outages.

Storage safeguards: 100 unfinished matches, 100 active tournaments, 1,000 presence records, and an 8 MiB world limit. These are not benchmarked capacity guarantees. Live chat retains 16 messages. Up to 100 completed game snapshots are retained for one hour; saved Game records remain. Completed brackets retain at most 100 entries for one day. Waiting private lobbies expire after one day. Outbox events expire after one hour.

Graceful backend shutdown preserves queues. Offline queue entries are retained for up to one day; tournament startup selects connected entrants only and waits when capacity is full. Reconnecting replaces the old presence record before checking connection capacity. An explicit client disconnect cancels matchmaking. Do not delete settlement records to retry results. Preserve backups before deployment or rollback.

## Checks

```
npm test --prefix server
npm test --prefix client
npm run build --prefix client
npm run test:integration --prefix server
SOX_LOAD_PAIRS=10 SOX_SOAK_SECONDS=600 npm run test:soak --prefix server
npm audit --prefix server
npm audit --prefix client
```

Integration/load tests create a disposable MongoDB replica set and never use MONGO_URI. First use downloads official MongoDB 7.0.14. Set MONGOMS_DOWNLOAD_DIR to a writable cache location if needed. The load harness accepts 1–100 pairs and 5–86,400 seconds. Repeat on staging hardware with deployment-like networking before claiming hosted capacity.
