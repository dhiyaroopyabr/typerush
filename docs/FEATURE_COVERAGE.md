# Requirement coverage

| Requirement | Implementation |
|---|---|
| Create room | `room:create` + `createRoom()` |
| Join with six-character code | `room:join` + Zod code schema |
| Shareable invite link | Client copies `/?room=<code>` and reads the query parameter |
| Multiple simultaneous rooms | Process-wide room registry `Map` |
| Live progress | Server computes progress and emits `race:progress` |
| Live WPM | Server computes WPM from correct characters and elapsed time |
| Live accuracy | Server computes positional accuracy |
| Ready-up | `room:ready` and room snapshots |
| Server-authoritative countdown | Host-only `race:start`, shared `startAt`, server timer |
| Official finish timestamps | Server sets `finishAt` when passage length is reached |
| Graceful disconnect | Stable player ID, hashed reconnect token, grace timer |
| Final leaderboard | `finalizeRace()` and `race:finished` |
| Throttled updates | Client 120 ms throttle + trailing flush; server 40 ms guard |
| Code mode | JavaScript, Python and C++ passage bank |
| Spectator mode | `room:spectate`; spectator is not a race participant |
| Colored ghost cursors | Other participants' typed positions are rendered as colored name markers |
| Race history | Optional Prisma persistence + `GET /api/races` |
| Automated tests | `server/src/rooms/roomManager.test.js` |

## Notes

- A race requires at least two players and all connected players to be ready.
- The server considers a player finished after the submitted text reaches the passage length. Mistyped characters count toward attempted progress but reduce accuracy and WPM's correct-character numerator.
- Race history requires PostgreSQL. Without `DATABASE_URL`, gameplay and the room-manager tests still work; the history endpoint returns an empty list.
- The backend is single-process. Multiple rooms are supported; multiple backend replicas are not supported without shared state and a Socket.IO adapter.
