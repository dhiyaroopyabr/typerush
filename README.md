# TypeRush — Multiplayer Typing Arena

A full-stack real-time typing race application built with Next.js, React, TypeScript, Node.js, Express, Socket.IO and PostgreSQL/Prisma.

> This repository is a complete learning-oriented MVP implementation. Active rooms are held in memory by one backend process; completed race records can be persisted to PostgreSQL. Multi-instance horizontal scaling (Redis adapter/shared state), production authentication, and durable active-room recovery are intentionally outside this single-server architecture.

## Features

### MVP
- Create multiple independent rooms concurrently on one Node.js server.
- Join through a six-character room code or shareable URL (`/?room=ABC123`).
- Server-generated room codes with collision checks.
- Host assignment and host reassignment after disconnect expiry.
- Unique display names within each room (case-insensitive).
- Room capacity enforcement (default: 8 players).
- Ready-up lobby and host-only race start.
- Server-authoritative 3-2-1 countdown using a shared start timestamp.
- Real-time progress, WPM and accuracy computed by the server.
- Server-recorded finish timestamps and final leaderboard.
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
- Automated room-manager unit tests.
- Optional PostgreSQL/Prisma race result persistence and recent-races API.

## Repository structure

```text
typerush/
├── client/                 # Next.js + React + TypeScript + Tailwind
│   └── src/
│       ├── app/             # UI and global styles
│       ├── lib/             # Shared Socket.IO client
│       └── types/           # Typed room/result contracts
├── server/                 # Express + Socket.IO backend
│   ├── prisma/              # PostgreSQL schema
│   └── src/
│       ├── game/            # Passage bank and selection
│       ├── lib/             # Persistence adapter
│       ├── rooms/           # In-memory room manager + tests
│       └── sockets/         # Real-time event handlers
├── docs/                    # Architecture and event reference
└── docker-compose.yml       # Local PostgreSQL
```

## Prerequisites

- Node.js 20 or newer
- npm
- Git
- Docker Desktop (only if enabling PostgreSQL persistence)

## Run locally

### 1. Configure the backend

```bash
cd server
cp .env.example .env
npm install
```

The backend can run without PostgreSQL. To enable persistence, start the database from the repository root:

```bash
docker compose up -d postgres
```

Then, from `server/`, generate Prisma Client and create the database tables:

```bash
npx prisma generate
npx prisma migrate dev --name init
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

1. Open the app in two or more independent browser sessions (normal + incognito is fine).
2. In session A, enter a name and create a room.
3. Copy the six-character room code or invite link.
4. In session B, enter a different name and join.
5. Mark both players ready.
6. The host chooses English, JavaScript, Python or C++ and starts the race.
7. Type in both sessions. Observe progress, WPM, accuracy and ghost cursor positions.
8. Open a third session and use the spectator option after the race begins.
9. Disconnect a player and reconnect within the configured grace period to test recovery.

To test multiple simultaneous rooms, create Room A in sessions A/B and Room B in sessions C/D. Each room should update independently.

## Environment variables

### Server (`server/.env`)

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4000` | HTTP/Socket.IO port |
| `CLIENT_ORIGIN` | `http://localhost:3000` | Allowed frontend origin |
| `DATABASE_URL` | local Postgres example | Optional Prisma connection |
| `ROOM_CAPACITY` | `8` | Maximum players per room |
| `RECONNECT_GRACE_MS` | `20000` | Reconnect window |
| `RACE_COUNTDOWN_MS` | `3000` | Countdown duration |
| `RACE_MAX_DURATION_MS` | `180000` | Maximum race duration |

### Client (`client/.env.local`)

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SERVER_URL` | `http://localhost:4000` | Backend URL |

## Tests

```bash
cd server
npm test
```

The current automated suite covers multiple rooms, room-code format, host assignment, duplicate names, capacity, safe snapshots, host reassignment and empty-room cleanup. Socket event integration and browser flows should additionally be tested manually or extended with Socket.IO integration tests.

## API and socket event overview

HTTP:
- `GET /api/health`
- `GET /api/races` (returns persisted history when PostgreSQL is configured)

Client → server Socket.IO:
- `room:create`
- `room:join`
- `room:spectate`
- `room:resume`
- `room:ready`
- `race:start`
- `race:typing`
- `room:leave`

Server → client:
- `server:welcome`
- `room:updated`
- `race:countdown`
- `race:started`
- `race:progress`
- `race:finished`

Room creation/join/resume/ready/start/leave use Socket.IO acknowledgements. Errors use `{ ok: false, error: { code, message } }`.

## Day-wise implementation map

Code comments identify the implementation milestones. This is a learning map, not a claim that every file was created on a specific calendar day.

| Day | Deliverable | Main files |
|---|---|---|
| 1 | Project structure, Express, Next.js, REST health endpoint, Socket.IO connection | `server/src/index.js`, `client/src/lib/socket.ts` |
| 2 | Multi-room manager, unique codes, joining, host assignment, capacity, validation | `server/src/rooms/roomManager.js`, `server/src/sockets/room.socket.js` |
| 3 | Player lists, room updates, invite links | `client/src/app/page.tsx`, room socket events |
| 4 | Ready-up and server-side race states | `room.socket.js` |
| 5 | Passage bank and typing interface | `server/src/game/passages.js`, `page.tsx` |
| 6 | Live multiplayer synchronization | `race:typing`, `race:progress` |
| 7 | Shared server countdown and official start timestamp | `race:start`, `race:countdown`, `race:started` |
| 8 | Server-side WPM, accuracy and progress | `calculateMetrics()` in `room.socket.js` |
| 9 | Throttled typing snapshots and server-side frequency guard | `sendTyping()` in `page.tsx`, `race:typing` handler |
| 10 | Finish detection, official finish time and leaderboard | `finalizeRace()` in `room.socket.js` |
| 11 | Reconnect token, grace period and host reassignment | `roomManager.js`, disconnect/resume handlers |
| 12 | JavaScript, Python and C++ typing passages | `server/src/game/passages.js` |
| 13 | Spectator mode and colored ghost cursors | `room:spectate`, `race:progress`, `page.tsx` |
| 14 | PostgreSQL persistence, Prisma schema and automated tests | `server/prisma/schema.prisma`, `persistence.js`, tests |
| 15 | Production build and deployment preparation | `Dockerfile`, env examples, this README |

## Important limitations and next engineering steps

- Active rooms are in memory and are lost on backend restart.
- Reconnect tokens are stored in memory; this is not durable session storage.
- One backend process is supported. Multiple backend instances require shared room state and a Socket.IO adapter (for example Redis).
- Anonymous display names are not account authentication. Add real authentication and authorization before public production use.
- The UI uses a lightweight monospace code display; a dedicated syntax-highlighting layer can be added as a visual enhancement.
- Add comprehensive Socket.IO integration tests, browser E2E tests, observability, and load tests before describing the service as production-hardened.
- Spectators can join after a race starts. This MVP does not yet provide a separate public room discovery directory.

## Deployment outline

- Frontend: Vercel (set `NEXT_PUBLIC_SERVER_URL` to the deployed backend URL).
- Backend: Render, Railway or a container host that supports persistent WebSocket connections (set `CLIENT_ORIGIN` to the deployed frontend URL).
- Database: Neon or another managed PostgreSQL provider (set `DATABASE_URL`, then run Prisma migrations).

For a real deployment, configure HTTPS/WSS, exact allowed origins, secure secrets, database backups, logging and monitoring.

## License

Educational project. Add a license before distributing or accepting external contributions.
