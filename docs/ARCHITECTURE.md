# TypeRush architecture notes

## Single-process, multi-room model

A single Node.js process can own many simultaneous rooms. `rooms` is a `Map<roomCode, room>` and `socketRoomIndex` is a reverse `Map<socketId, roomCode>`. Each application room also maps to a Socket.IO room with the same code. Application state is authoritative; Socket.IO rooms are the transport-level broadcast groups.

## Room lifecycle

`waiting -> countdown -> racing -> finished`

- `waiting`: players join and toggle ready.
- `countdown`: host has passed server validation; the server broadcasts one future `startAt` timestamp.
- `racing`: server opens typing and computes metrics from submitted text snapshots.
- `finished`: server has terminal outcomes for all participants or the maximum duration expires.

## Metric definitions

- Correct characters: positional character matches between submitted text and the server's passage.
- WPM: `(correctCharacters / 5) / elapsedMinutes`.
- Accuracy: `correctCharacters / attemptedCharacters * 100`; empty input is 100%.
- Progress: `min(100, typedCharacters / passageLength * 100)`.

The client does not submit authoritative metrics or finish timestamps.

## Reconnection

Players receive a random reconnect token at room creation/join. The backend stores only its SHA-256 hash in the token index. On disconnect, the player remains reserved for `RECONNECT_GRACE_MS`. A valid resume binds the stable player ID to the new socket ID. Expired racing players are retained in the result list as DNF; expired waiting-room players are removed.

## Scaling boundary

The Maps are process-local. A second backend process cannot see the first process's rooms. Horizontal scaling requires shared room state/coordination and a Socket.IO adapter; do not simply run multiple replicas with the current in-memory room manager.
