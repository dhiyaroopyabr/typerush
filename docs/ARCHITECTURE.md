# TypeRush architecture notes

## Single-process, multi-room model

A single Node.js process can own many simultaneous rooms. `rooms` is a `Map<roomCode, room>` and `socketRoomIndex` is a reverse `Map<socketId, roomCode>`. Each application room also maps to a Socket.IO room with the same code. Application state is authoritative; Socket.IO rooms are the transport-level broadcast groups.

## Room lifecycle

`waiting -> countdown -> racing -> finish_window -> finished`

- `waiting`: players join and toggle readiness. The host can start once at least two players are connected and every player, including the host, is ready. Changing room settings or disconnecting resets readiness.
- `countdown`: host has passed server validation; the server broadcasts one future `startAt` timestamp.
- `racing`: server opens typing and computes metrics from throttled text snapshots and the buffered keystroke events. Time Trial races end at their configured deadline.
- `finish_window`: in non-Time-Trial races, the first validated finisher starts a server-controlled 60-second window. Remaining players can type; the window ends early when all finish.
- `finished`: remaining racers become DNF and their metrics freeze. Ranked results require at least 85% keystroke accuracy; Accuracy races retain their 95% threshold. Rounded net-WPM ties are broken by exact net WPM, then accuracy.

The backend stores the absolute finish-window deadline, checks it when timer callbacks and typing updates run, and uses one idempotent finalizer to broadcast final results. Results remain available in the active room only and are not persisted. `RACE_FINISH_WINDOW_MS` defaults to 60000. The `race:finish-window` event includes `endsAt` for synchronized client countdowns; `race:player-finished` announces later finishers and `race:finished` carries final results.

## Metric definitions

- Net WPM: `(correctWordChars / 5) / elapsedMinutes`; only complete, exactly matching words count, along with a correct trailing word separator.
- Gross WPM: `(totalKeystrokes / 5) / elapsedMinutes`.
- Accuracy: `correctKeystrokes / totalKeystrokes * 100`; corrected typos remain in the denominator, and empty input is 100%.
- Progress advances by target-word characters and separators, so a typo in one word does not shift later words.

The client sends buffered key operations with text snapshots. The server validates and replays those operations to derive keystroke accuracy, WPM, and finish state.

## Reconnection

Players receive a random reconnect token at room creation/join. The backend stores only its SHA-256 hash in the token index. On disconnect, the player remains reserved for `RECONNECT_GRACE_MS`. A valid resume binds the stable player ID to the new socket ID. Expired racing players are retained in the result list as DNF; expired waiting-room players are removed. Rooms with no connected players or spectators are deleted after `ROOM_INACTIVITY_MS` (five minutes by default); a player or spectator rejoining cancels the expiry timer.

## Scaling boundary

The Maps are process-local. A second backend process cannot see the first process's rooms. Horizontal scaling requires shared room state/coordination and a Socket.IO adapter; do not simply run multiple replicas with the current in-memory room manager.
