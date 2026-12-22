# TypeRush — Multiplayer Typing Arena

A full-stack real-time typing race application built with Next.js, React, TypeScript, Node.js, Express and Socket.IO.

> This is a learning-oriented MVP implementation. Rooms and results are held in memory by one backend process and are not saved after the room is removed or the server restarts. Multi-instance horizontal scaling (Redis adapter/shared state), production authentication, and durable active-room recovery are intentionally outside this single-server architecture.

## Requested multiplayer MVP coverage

| Requirement | Status | Implementation notes |
|---|---|---|
| Create/join rooms by six-character code or shareable link | Implemented | Invite links open `/play?room=<code>` and prefill the room code. |
| Broadcast progress, live WPM and accuracy | Implemented | The server calculates these metrics and broadcasts `race:progress` updates. |
| Server-authoritative race lifecycle and synchronized countdown | Implemented | The host starts a waiting room; the server selects the passage and broadcasts a shared countdown/start timestamp. |
| Lobby ready-up | Implemented | Every connected player, including the host, must ready up; the server enforces the gate before starting. |
| Graceful mid-race disconnect and final leaderboard | Implemented | Reconnect is allowed during the grace period; expired racers are recorded as DNF/abandoned in final results. |
| Throttled client updates | Implemented | Client sends snapshots at about 120 ms intervals; server rejects updates arriving within 40 ms, except completion snapshots. |
| Code passages | Implemented | English, JavaScript, Python and C++ passages are available. |
| Spectating or ghost cursors | Implemented | Spectators can watch active races, and other racers' positions are shown as colored cursors. |

## Features

### MVP
- Create multiple independent rooms concurrently on one Node.js server.
- Join through a six-character room code or shareable URL (`/play?room=ABC123`).
- Server-generated room codes with collision checks.
- Host assignment and host reassignment after disconnect expiry.
- Unique display names within each room (case-insensitive).
- Room capacity enforcement (default: 8 players).
- Empty rooms are removed after five minutes without connected players or spectators (configurable).
- Lobby ready-up; the host can start once at least two connected players are ready.
- Server-authoritative 3-2-1 countdown using a shared start timestamp.
- The server randomly chooses a track and passage when the host leaves either unselected.
- Real-time progress, WPM and accuracy computed by the server.
- Server-recorded finish timestamps and final leaderboard.
- A one-minute finish window after the first finisher in non-Time-Trial races.
- Reconnection grace period with stable player ID and reconnect token.

### Brownie points
- Client typing snapshots throttled to approximately 120 ms, with trailing flush; server also applies a basic minimum update interval.
- English, JavaScript, Python and C++ passage modes. Code whitespace is preserved.
- Spectator mode that does not participate in race calculations.
- Colored ghost cursor labels showing other players' current text positions.

### Engineering quality
- Room manager separated from Socket.IO event handlers.
- Reverse socket-to-room membership index.
- Structured Socket.IO acknowledgement responses and validation.
- Express security headers, HTTP rate limiting, payload size limits and CORS configuration.
- Automated metrics, passage, race-manager, room-manager and mocked Socket.IO tests.

## Repository structure

```text
typerush/
├── client/
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx       # Root layout, metadata and persistent app providers
│   │   │   ├── page.tsx         # Landing route
│   │   │   ├── play/page.tsx    # Room-entry and play route
│   │   │   └── globals.css      # Global styles, theme and responsive layouts
│   │   ├── components/
│   │   │   ├── app/
│   │   │   │   ├── AppScreen.tsx         # Route-aware landing, lobby and race screen
│   │   │   │   └── TypeRushProvider.tsx  # Room/socket/typing state shared across routes
│   │   │   ├── common/
│   │   │   │   ├── FireworkBurst.tsx
│   │   │   │   ├── Header.tsx
│   │   │   │   ├── Icons.tsx
│   │   │   │   ├── KeycapOrb.tsx
│   │   │   │   ├── MotionProvider.tsx
│   │   │   │   ├── ThemedSelect.tsx
│   │   │   │   └── TypingAnimation.tsx
│   │   │   ├── lobby/
│   │   │   │   ├── LandingHero.tsx
│   │   │   │   ├── LobbyPanel.tsx
│   │   │   │   └── RoomWaitingView.tsx
│   │   │   └── race/
│   │   │       ├── RaceArena.tsx
│   │   │       └── RaceSidebar.tsx
│   │   ├── hooks/
│   │   │   ├── useRoom.ts
│   │   │   ├── useSocket.ts
│   │   │   └── useTyping.ts
│   │   ├── lib/
│   │   │   └── socket.ts        # Shared Socket.IO connection and acknowledgement helper
│   │   ├── types/
│   │   │   ├── player.ts        # Player and reconnect credential types
│   │   │   ├── race.ts          # Race, mode and result types
│   │   │   └── room.ts          # Room, player and acknowledgement types
│   │   └── utils/
│   │       ├── constants.ts     # Race modes and UI constants
│   │       ├── ghost.ts         # Race result formatting helpers
│   │       └── motion.ts        # Shared animation settings
│   ├── .env.local.example  # Frontend environment-variable template
│   ├── next.config.ts      # Next.js configuration
│   ├── package.json        # Frontend scripts and dependencies
│   ├── postcss.config.mjs  # PostCSS/Tailwind CSS pipeline
│   ├── tailwind.config.ts  # Tailwind content and theme configuration
│   └── tsconfig.json       # TypeScript compiler and path alias configuration
├── server/
│   ├── src/
│   │   ├── game/
│   │   │   ├── metrics.js      # Server-authoritative WPM, accuracy and progress
│   │   │   ├── metrics.test.js # Metric and passage-completion tests
│   │   │   ├── passages.js     # English/code passage bank and selection
│   │   │   ├── passages.test.js # Passage pool and random selection tests
│   │   │   ├── raceManager.js  # Countdown, typing validation and race finalization
│   │   │   └── raceManager.test.js # Race ranking and random track tests
│   │   ├── config/
│   │   │   └── env.js          # Server environment defaults
│   │   ├── middleware/
│   │   │   └── security.js     # HTTP security and rate-limit middleware
│   │   ├── rooms/
│   │   │   ├── roomManager.js  # In-memory rooms, players, sockets and reconnect data
│   │   │   └── roomManager.test.js # Room lifecycle, validation and cleanup tests
│   │   ├── sockets/
│   │   │   ├── room.socket.js  # Socket events and room/race coordination
│   │   │   ├── room.socket.test.js # Mocked Socket.IO handler tests
│   │   │   └── socketValidation.js # Incoming event schemas and acknowledgements
│   │   └── index.js            # Express, HTTP, Socket.IO and server startup
│   ├── .env.example        # Backend environment-variable template
│   └── package.json        # Backend scripts and dependencies
├── docs/
│   ├── ARCHITECTURE.md     # Process model, race lifecycle and reconnection design
│   └── FEATURE_COVERAGE.md # Implemented feature and test coverage reference
└── README.md                # Setup, usage and project overview
```

### Key file responsibilities

- **`client/src/app/page.tsx`** renders the landing route; **`client/src/app/play/page.tsx`** renders the play route.
- **`client/src/components/app/AppScreen.tsx`** selects the landing, room-entry, waiting-room or active-race screen from the current route and room state.
- **`client/src/components/app/TypeRushProvider.tsx`** owns room, socket and typing state above both routes so navigation does not discard an active session.
- **`client/src/components/lobby/LandingHero.tsx`**, **`LobbyPanel.tsx`** and **`RoomWaitingView.tsx`** provide the landing CTA, room entry, and lobby configuration/player list.
- **`client/src/components/race/RaceArena.tsx`** renders the passage, live player metrics, colored ghost cursors and final results.
- **`client/src/hooks/useRoom.ts`** handles room events, reconnects, invite links and race state; **`useTyping.ts`** throttles typing snapshots; **`useSocket.ts`** manages the Socket.IO connection.
- **`client/src/app/layout.tsx`** is the Next.js root layout and provides metadata and persistent providers.
- **`client/src/app/globals.css`** defines the shared visual theme and global Tailwind CSS styles.
- **`client/src/lib/socket.ts`** creates the shared browser Socket.IO client and wraps emitted events in timeout-aware acknowledgement promises.
- **`client/src/types/`** defines room, player, race and response payloads.
- **`server/src/index.js`** is the backend entry point. It configures Express security/CORS/rate limiting, health/room/passage APIs, Socket.IO and graceful process shutdown.
- **`server/src/rooms/roomManager.js`** is the in-memory application-state authority. It creates unique room codes, maintains socket membership and reconnect credentials, and removes or reassigns rooms and hosts.
- **`server/src/sockets/room.socket.js`** validates Socket.IO requests and coordinates room actions, ready-up, server-timed races, disconnect grace periods and live events.
- **`server/src/game/raceManager.js`** selects the room passage, controls the server countdown and deadlines, validates typing snapshots, and finalizes results.
- **`server/src/game/metrics.js`** computes authoritative progress, WPM and accuracy; **`passages.js`** supplies English and code passages.
- **`server/src/rooms/roomManager.test.js`** verifies core room-manager behavior through unit tests.
- **`server/src/sockets/room.socket.test.js`** verifies a race-finish event flow using mocked Socket.IO objects.

## Prerequisites

- Node.js 20 or newer
- npm
- Git

## Run locally

### 1. Configure the backend

```bash
cd server
cp .env.example .env
npm install
```

### 2. Configure the frontend

In a second terminal:

```bash
cd client
cp .env.local.example .env.local
npm install
```

### 3. Start both applications

Terminal 1:

```bash
cd server
npm run dev
```

Terminal 2:

```bash
cd client
npm run dev
```

Open **http://localhost:3000**. The backend health endpoint is **http://localhost:4000/api/health**.

## Test the multiplayer flow

Race lifecycle: `waiting -> countdown -> racing -> finish_window -> finished`. At least two players must be connected and every player, including the host, must ready up before the host can start. In non-Time-Trial races, the first validated finisher opens a server-controlled one-minute window so remaining racers can continue typing; it closes early if everyone finishes. Time Trial ends at its configured deadline. Ranked results require at least 85% accuracy; Accuracy races require 95%. Time Trial ranks by WPM, accuracy and progress; Accuracy races rank by accuracy and WPM; other races rank completed racers by WPM, accuracy and official finish time. Results also include a display score of `WPM + 0.1 × accuracy`. Players who do not complete by closure are marked DNF.

1. Open the app in two or more independent browser sessions (normal + incognito is fine).
2. In session A, enter a name and create a room.
3. Copy the six-character room code or invite link.
4. In session B, enter a different name and join.
5. Each player (including the host) marks themselves ready. The host can choose English, JavaScript, Python or C++; if the track or passage is left unselected, the server chooses randomly at race start.
6. Type in both sessions. Observe progress, WPM, accuracy and ghost cursor positions.
7. Open a third session and use the spectator option after the race begins.
8. Disconnect a player before the start to verify their ready status resets; reconnect and ready up again.

To test multiple simultaneous rooms, create Room A in sessions A/B and Room B in sessions C/D. Each room should update independently.

## Environment variables

### Server (`server/.env`)

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | HTTP/Socket.IO port |
| `CLIENT_ORIGIN` | `http://localhost:3000` | Allowed frontend origin |
| `ROOM_CAPACITY` | `8` | Maximum players per room |
| `RECONNECT_GRACE_MS` | `20000` | Reconnect window |
| `ROOM_INACTIVITY_MS` | `300000` | Empty-room expiry |
| `RACE_COUNTDOWN_MS` | `3000` | Countdown duration |
| `RACE_FINISH_WINDOW_MS` | `60000` | Time allowed after the first finisher |

### Client (`client/.env.local`)

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SERVER_URL` | `http://localhost:4000` | Backend URL |

## Tests

```bash
cd server
npm test
```

The automated suite covers typing metrics, passage selection, race ranking, room lifecycle and mocked Socket.IO flows. It does not replace full browser-to-server multiplayer tests; those should also be checked manually or covered by future end-to-end tests.

## API and socket event overview

HTTP:
- `GET /api/health`
- `GET /api/passages?mode=<mode>&raceType=<type>`
- `GET /api/rooms` (public waiting rooms)

Client → server Socket.IO:
- `room:create`
- `room:join`
- `room:spectate`
- `room:resume`
- `room:ready`
- `room:configure`
- `race:start`
- `race:typing`
- `room:leave`

Server → client:
- `server:welcome`
- `room:updated`
- `race:countdown`
- `race:started`
- `race:progress`
- `race:finish-window` (first finisher and absolute window deadline)
- `race:player-finished` (additional finisher during the window)
- `race:finished`

Room creation/join/spectate/resume/ready/configure/start/leave use Socket.IO acknowledgements. Errors use `{ ok: false, error: { code, message } }`. Changing room settings or disconnecting resets readiness; the server only starts a race when at least two connected players are all ready.

## Day-wise implementation map

Code comments identify the implementation milestones. This is a learning map, not a claim that every file was created on a specific calendar day.

| Day | Deliverable | Main files |
|---|---|---|
| 1 | Project structure, Express, Next.js, REST health endpoint, Socket.IO connection | `server/src/index.js`, `client/src/lib/socket.ts` |
| 2 | Multi-room manager, unique codes, joining, host assignment, capacity, validation | `server/src/rooms/roomManager.js`, `server/src/sockets/room.socket.js` |
| 3 | Player lists, room updates, invite links | `LobbyPanel.tsx`, `useRoom.ts`, room socket events |
| 4 | Host-started race states and server-side race termination | `room.socket.js`, `raceManager.js` |
| 5 | Passage bank and typing interface | `server/src/game/passages.js`, `RaceArena.tsx`, `useTyping.ts` |
| 6 | Live multiplayer synchronization | `race:typing`, `race:progress` |
| 7 | Shared server countdown and official start timestamp | `race:start`, `race:countdown`, `race:started` |
| 8 | Server-side WPM, accuracy and progress | `calculateMetrics()` in `server/src/game/metrics.js` |
| 9 | Throttled typing snapshots and server-side frequency guard | `sendTyping()` in `useTyping.ts`, `race:typing` handler |
| 10 | First finish, one-minute window, DNF handling and mode-specific leaderboard | `finalizeRace()` in `server/src/game/raceManager.js` |
| 11 | Reconnect token, grace period and host reassignment | `roomManager.js`, disconnect/resume handlers |
| 12 | JavaScript, Python and C++ typing passages | `server/src/game/passages.js` |
| 13 | Spectator mode and colored ghost cursors | `room:spectate`, `race:progress`, `RaceArena.tsx` |
| 14 | Automated room and Socket.IO handler tests | `server/src/rooms/roomManager.test.js`, `server/src/sockets/room.socket.test.js` |
| 15 | Production build and deployment preparation | env examples, this README |

## Important limitations and next engineering steps

- Active rooms are in memory and are lost on backend restart.
- Reconnect tokens are stored in memory; this is not durable session storage.
- One backend process is supported. Multiple backend instances require shared room state and a Socket.IO adapter (for example Redis).
- Anonymous display names are not account authentication. Add real authentication and authorization before public production use.
- The UI uses a lightweight monospace code display; a dedicated syntax-highlighting layer can be added as a visual enhancement.
- Add comprehensive Socket.IO integration tests, browser E2E tests, observability, and load tests before describing the service as production-hardened.
- Spectators can join after a race starts. Public waiting rooms are listed on the room-entry screen; there is no separate discovery page.

## Deployment outline

- Frontend: Vercel (set `NEXT_PUBLIC_SERVER_URL` to the deployed backend URL).
- Backend: Render, Railway or a container host that supports persistent WebSocket connections (set `CLIENT_ORIGIN` to the deployed frontend URL).

For a real deployment, configure HTTPS/WSS, exact allowed origins, secure secrets, logging and monitoring.

## License

Educational project. Add a license before distributing or accepting external contributions.
