# Requirement coverage

| Requirement | Status | Implementation |
|---|---|---|
| Create room | Implemented | `room:create` + `createRoom()` |
| Join with six-character code | Implemented | `room:join` + Zod code schema |
| Shareable invite link | Implemented | Copies `/play?room=<code>`; `useRoom` reads the query and prefills the room-code field. |
| Multiple simultaneous rooms | Implemented | Process-wide room registry `Map` |
| Live progress | Implemented | Server computes progress and emits `race:progress` |
| Live WPM | Implemented | Net WPM counts only complete correct words and separators; gross WPM counts character keystrokes |
| Live accuracy | Implemented | Server derives keystroke accuracy, including corrected typos, from buffered key events |
| Lobby ready-up | Implemented | Each player toggles `room:ready`; the server requires at least two connected players and every room player to be ready before starting. |
| Server-authoritative countdown | Implemented | Host-only `race:start`, shared `startAt`, server timer |
| Official finish timestamps | Implemented | Server sets `finishAt` when passage length is reached |
| Graceful disconnect | Implemented | Stable player ID, hashed reconnect token and grace timer; expired racers are finalized as DNF/abandoned. |
| Final leaderboard | Implemented | `finalizeRace()` and `race:finished` |
| Throttled updates | Implemented | Client 120 ms throttle + trailing flush; server 40 ms guard |
| Code mode | Implemented | JavaScript, Python and C++ passage bank |
| Spectator mode | Implemented | `room:spectate`; spectators are not race participants |
| Colored ghost cursors | Implemented | Other participants' typed positions are rendered as colored markers |
| Automated tests | Partial | Room-manager suite plus a mocked Socket.IO finish-flow test; no browser-to-server E2E suite. |

## Notes

- A race requires at least two connected players, and every player including the host must be ready. Changing room settings or disconnecting resets readiness.
- The server considers a player finished after all target words are entered. A word is credited only when it exactly matches and is committed with its separator; fixed typos still count against keystroke accuracy.
- Ranked results require at least 85% keystroke accuracy; Accuracy races retain their 95% threshold. Rounded net-WPM ties use unrounded net WPM, then accuracy.
- Non-Time-Trial races use a finish window; Time Trial ends at its configured deadline. Result ordering remains mode-specific.
- Race and room data exist only in memory and are lost when the room is deleted or the backend restarts.
- The backend is single-process. Multiple rooms are supported; multiple backend replicas are not supported without shared state and a Socket.IO adapter.
