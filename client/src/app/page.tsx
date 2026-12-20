"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { socket, emitWithAck } from "@/lib/socket";
import type { AckResponse, GameMode, Result, Room } from "@/types/room";

type Credentials = { playerId: string; reconnectToken: string; roomCode: string };
type ProgressUpdate = { playerId: string; name: string; typedLength: number; progress: number; wpm: number; accuracy: number; finished: boolean };
const CREDENTIAL_KEY = "typerush.credentials.v1";
const modeLabels: Record<GameMode, string> = { english: "English", javascript: "JavaScript", python: "Python", cpp: "C++" };

export default function Home() {
  const [connected, setConnected] = useState(false);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [room, setRoom] = useState<Room | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [mode, setMode] = useState<GameMode>("english");
  const [typedText, setTypedText] = useState("");
  const [countdown, setCountdown] = useState<number | null>(null);
  const [results, setResults] = useState<Result[] | null>(null);
  const [progressUpdates, setProgressUpdates] = useState<Record<string, ProgressUpdate>>({});
  const [isSpectator, setIsSpectator] = useState(false);
  const [notice, setNotice] = useState("");
  const [history, setHistory] = useState<Array<{ id: string; roomCode: string; mode: string; finishedAt: string; participants: Array<{ playerName: string; wpm: number; accuracy: number }> }>>([]);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastSentAt = useRef(0);
  const pendingText = useRef("");
  const flushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const credentialsRef = useRef<Credentials | null>(null);
  const shouldResumeRef = useRef(false);

  const myPlayer = useMemo(() => room?.players.find((p) => p.id === credentialsRef.current?.playerId) ?? null, [room]);

  const applyRoomResponse = useCallback((response: AckResponse<{ room: Room; credentials?: { playerId: string; reconnectToken: string }; spectator?: boolean; typedText?: string; results?: Result[] | null }>) => {
    if (!response.ok || !response.data) throw new Error(response.error?.message || "Request failed.");
    setRoom(response.data.room);
    if (response.data.credentials) {
      const credentials: Credentials = { ...response.data.credentials, roomCode: response.data.room.code };
      credentialsRef.current = credentials;
      localStorage.setItem(CREDENTIAL_KEY, JSON.stringify(credentials));
    }
    if (response.data.spectator) setIsSpectator(true);
    if (typeof response.data.typedText === "string") setTypedText(response.data.typedText);
    if (response.data.results) setResults(response.data.results);
    setError("");
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem(CREDENTIAL_KEY);
    if (saved) {
      try { credentialsRef.current = JSON.parse(saved) as Credentials; shouldResumeRef.current = true; }
      catch { localStorage.removeItem(CREDENTIAL_KEY); }
    }
    const queryCode = new URLSearchParams(window.location.search).get("room");
    if (queryCode) setCode(queryCode.toUpperCase());

    const onConnect = async () => {
      setConnected(true);
      if (shouldResumeRef.current && credentialsRef.current) {
        shouldResumeRef.current = false;
        try {
          const response = await emitWithAck<AckResponse<{ room: Room; typedText?: string; results?: Result[] | null }>>("room:resume", {
            playerId: credentialsRef.current.playerId,
            reconnectToken: credentialsRef.current.reconnectToken
          });
          applyRoomResponse(response);
          setNotice("Reconnected to your room.");
        } catch {
          localStorage.removeItem(CREDENTIAL_KEY);
          credentialsRef.current = null;
          setNotice("Your previous room session is no longer available. Join or create a room.");
        }
      }
    };
    const onDisconnect = () => {
      setConnected(false);
      if (credentialsRef.current) shouldResumeRef.current = true;
    };
    const onRoomUpdated = (updated: Room) => setRoom(updated);
    const onCountdown = (payload: { startAt: number; passage: string; mode: GameMode }) => {
      setRoom((current) => current ? { ...current, status: "countdown", startAt: payload.startAt, passage: payload.passage, mode: payload.mode } : current);
      setTypedText(""); setResults(null); setCountdown(Math.max(0, Math.ceil((payload.startAt - Date.now()) / 1000)));
    };
    const onStarted = (payload: { startedAt: number; passage: string; mode: GameMode }) => {
      setRoom((current) => current ? { ...current, status: "racing", startedAt: payload.startedAt, passage: payload.passage, mode: payload.mode } : current);
      setCountdown(null); setTypedText(""); setProgressUpdates({}); inputRef.current?.focus();
    };
    const onProgress = (update: ProgressUpdate) => setProgressUpdates((current) => ({ ...current, [update.playerId]: update }));
    const onFinished = (payload: { room: Room; results: Result[] }) => {
      setRoom(payload.room); setResults(payload.results); setTypedText(payload.room.passage || ""); setCountdown(null);
    };
    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("room:updated", onRoomUpdated);
    socket.on("race:countdown", onCountdown);
    socket.on("race:started", onStarted);
    socket.on("race:progress", onProgress);
    socket.on("race:finished", onFinished);
    socket.connect();
    return () => {
      socket.off("connect", onConnect); socket.off("disconnect", onDisconnect);
      socket.off("room:updated", onRoomUpdated); socket.off("race:countdown", onCountdown);
      socket.off("race:started", onStarted); socket.off("race:progress", onProgress);
      socket.off("race:finished", onFinished);
      socket.disconnect();
    };
  }, [applyRoomResponse]);

  useEffect(() => {
    const base = process.env.NEXT_PUBLIC_SERVER_URL || "http://localhost:4000";
    fetch(`${base}/api/races`).then((response) => response.ok ? response.json() : null)
      .then((payload) => { if (payload?.ok && Array.isArray(payload.data)) setHistory(payload.data); })
      .catch(() => { /* race history is optional when PostgreSQL is not configured */ });
  }, [results]);

  useEffect(() => {
    if (!room?.startAt || room.status !== "countdown") return;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((room.startAt! - Date.now()) / 1000));
      setCountdown(remaining);
    }, 80);
    return () => window.clearInterval(timer);
  }, [room?.startAt, room?.status]);

  const request = async (event: string, payload: unknown) => {
    setBusy(true); setError("");
    try {
      const response = await emitWithAck<AckResponse>(event, payload);
      applyRoomResponse(response as AckResponse<{ room: Room; credentials?: { playerId: string; reconnectToken: string }; spectator?: boolean; typedText?: string; results?: Result[] | null }>);
      if (event === "room:create" || event === "room:join") window.history.replaceState({}, "", `/?room=${(response as any).data.room.code}`);
    } catch (err) { setError(err instanceof Error ? err.message : "Something went wrong."); }
    finally { setBusy(false); }
  };

  const createRoom = () => {
    if (!connected) return setError("Connecting to server. Try again in a moment.");
    void request("room:create", { playerName: name });
  };
  const joinRoom = () => {
    if (!connected) return setError("Connecting to server. Try again in a moment.");
    void request("room:join", { playerName: name, roomCode: code });
  };
  const spectate = () => void request("room:spectate", { playerName: name || "Spectator", roomCode: room?.code || code });

  const sendTyping = (value: string, force = false) => {
    pendingText.current = value;
    const now = Date.now();
    const remaining = 120 - (now - lastSentAt.current);
    if (!force && remaining > 0) {
      if (!flushTimer.current) {
        flushTimer.current = setTimeout(() => {
          flushTimer.current = null;
          lastSentAt.current = Date.now();
          socket.emit("race:typing", { typedText: pendingText.current });
        }, remaining);
      }
      return;
    }
    if (flushTimer.current) { clearTimeout(flushTimer.current); flushTimer.current = null; }
    lastSentAt.current = now;
    socket.emit("race:typing", { typedText: value });
  };
  const onTyping = (value: string) => {
    setTypedText(value);
    const passage = room?.passage || "";
    if (value.length >= passage.length) sendTyping(value, true);
    else sendTyping(value);
  };

  const setPlayerReady = async () => {
    try {
      const next = !ready;
      const response = await emitWithAck<AckResponse>("room:ready", { ready: next });
      if (!response.ok) throw new Error(response.error?.message || "Could not update ready status.");
      setReady(next);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not update ready status."); }
  };
  const startRace = async () => {
    try {
      const response = await emitWithAck<AckResponse>("race:start", { mode });
      if (!response.ok) throw new Error(response.error?.message || "Could not start race.");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not start race."); }
  };
  const leaveRoom = async () => {
    try { await emitWithAck("room:leave", {}); } catch { /* local cleanup still proceeds */ }
    localStorage.removeItem(CREDENTIAL_KEY); credentialsRef.current = null;
    setRoom(null); setResults(null); setTypedText(""); setProgressUpdates({}); setIsSpectator(false); setReady(false);
    window.history.replaceState({}, "", "/");
  };
  const copyInvite = async () => {
    if (!room) return;
    const link = `${window.location.origin}/?room=${room.code}`;
    try { await navigator.clipboard.writeText(link); setNotice("Invite link copied!"); }
    catch { setNotice(`Share this link: ${link}`); }
  };

  const passage = room?.passage || "";
  const typingActive = room?.status === "racing" && !isSpectator && !myPlayer?.finished && !results;
  const readyCount = room?.players.filter((p) => p.ready && p.connected).length || 0;

  return (
    <main className="min-h-screen px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-5xl">
        <header className="mb-8 text-center">
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-sky-400/20 bg-sky-400/5 px-3 py-1 text-xs font-semibold tracking-wide text-sky-300">REAL-TIME MULTIPLAYER TYPING</div>
          <h1 className="text-4xl font-black tracking-tight sm:text-5xl">Type<span className="text-sky-400">Rush</span></h1>
          <p className="mt-2 text-sm text-slate-400">Challenge friends. Type fast. Own the leaderboard.</p>
          <div className="mt-4 flex items-center justify-center gap-2 text-xs text-slate-400">
            <span className={`h-2 w-2 rounded-full ${connected ? "bg-emerald-400" : "bg-rose-400"}`} />
            Server: <span className={connected ? "text-emerald-400" : "text-rose-400"}>{connected ? "Connected" : "Disconnected"}</span>
          </div>
        </header>

        {!room ? (
          <section className="panel mx-auto max-w-xl rounded-3xl p-6 sm:p-8">
            <h2 className="text-xl font-bold">Enter the arena</h2>
            <p className="mt-1 text-sm text-slate-400">Create a private room or join your friends with a room code.</p>
            <label className="mt-6 block text-sm font-medium text-slate-300">Your display name</label>
            <input className="field mt-2" value={name} onChange={(e) => setName(e.target.value)} maxLength={20} placeholder="e.g. Dhiya" />
            <button className="btn-primary mt-4 w-full" disabled={!connected || busy} onClick={createRoom}>{busy ? "Please wait…" : "Create a room"}</button>
            <div className="my-5 flex items-center gap-3 text-xs text-slate-500"><span className="h-px flex-1 bg-slate-700" /> OR JOIN AN EXISTING ROOM <span className="h-px flex-1 bg-slate-700" /></div>
            <div className="flex gap-2">
              <input className="field uppercase tracking-[.2em]" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 6))} placeholder="6-CHAR CODE" maxLength={6} />
              <button className="btn-green shrink-0" disabled={!connected || busy} onClick={joinRoom}>Join</button>
            </div>
            <button className="btn-secondary mt-2 w-full" disabled={!connected || busy} onClick={() => void request("room:spectate", { playerName: name || "Spectator", roomCode: code })}>Watch a race as spectator</button>
            {error && <p role="alert" className="mt-4 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-sm text-rose-300">{error}</p>}
            {notice && <p className="mt-3 text-sm text-sky-300">{notice}</p>}
          </section>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]">
            <section className="panel rounded-3xl p-5 sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-xs font-semibold uppercase tracking-[.18em] text-slate-500">Room lobby</p><h2 className="mt-1 text-2xl font-bold">{room.status === "waiting" ? "Get ready to race" : "Race arena"}</h2></div>
                <button className="btn-secondary text-sm" onClick={copyInvite}>Copy invite link</button>
              </div>
              <div className="mt-5 rounded-2xl border border-sky-400/10 bg-slate-800/80 p-5 text-center">
                <p className="text-xs tracking-widest text-slate-400">ROOM CODE</p>
                <p className="mt-1 text-3xl font-black tracking-[.24em] text-emerald-400">{room.code}</p>
                <p className="mt-2 text-xs text-slate-500">{room.playerCount}/{room.maxPlayers} players · {room.spectatorCount} spectators</p>
              </div>

              {room.status === "waiting" ? (
                <div className="mt-6 space-y-4">
                  <div className="flex items-center justify-between"><h3 className="font-bold">Players in room</h3><span className="text-xs text-slate-400">{readyCount}/{room.playerCount} ready</span></div>
                  {room.players.map((player) => <div key={player.id} className="flex items-center justify-between rounded-xl bg-slate-800/80 px-4 py-3"><div className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-full bg-slate-700 text-xs font-bold">{player.name.slice(0, 1).toUpperCase()}</span><div><p className="text-sm font-semibold">{player.name}</p><p className="text-xs text-slate-500">{player.connected ? (player.ready ? "Ready" : "Not ready") : "Reconnecting…"}</p></div></div><div className="flex items-center gap-2">{player.isHost && <span className="text-xs font-bold text-amber-300">HOST</span>}{player.ready && <span className="text-emerald-400">✓</span>}</div></div>)}
                  <div className="flex flex-wrap gap-2 pt-2">
                    {!isSpectator && <button className="btn-green flex-1" onClick={setPlayerReady}>{myPlayer?.ready ? "Cancel ready" : "I'm ready"}</button>}
                    {myPlayer?.isHost && <><select className="field min-w-0 flex-1" value={mode} onChange={(e) => setMode(e.target.value as GameMode)}><option value="english">English passage</option><option value="javascript">JavaScript code</option><option value="python">Python code</option><option value="cpp">C++ code</option></select><button className="btn-primary flex-1" onClick={startRace}>Start race</button></>}
                  </div>
                  <p className="text-center text-xs text-slate-500">At least two players must be connected and ready. The host controls the start.</p>
                </div>
              ) : (
                <div className="mt-6 space-y-4">
                  <div className="flex items-center justify-between"><h3 className="font-bold">{room.status === "finished" ? "Final standings" : "Live race"}</h3><span className="rounded-full bg-sky-400/10 px-3 py-1 text-xs font-semibold text-sky-300">{modeLabels[room.mode]}</span></div>
                  {countdown !== null && room.status === "countdown" && <div className="py-5 text-center"><p className="text-sm text-slate-400">Race starts in</p><p className="text-6xl font-black text-sky-300">{countdown}</p></div>}
                  {passage && <div className="relative rounded-2xl border border-slate-700 bg-[#080f20] p-4"><p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Race passage</p><pre className="whitespace-pre-wrap break-words font-mono text-sm leading-7"><code>{Array.from(passage).map((char, index) => { const typed = typedText[index]; const cls = typed === undefined ? (index === typedText.length && typingActive ? "char-current" : "text-slate-400") : typed === char ? "char-correct" : "char-wrong"; return <span key={index} className={`${cls} relative`}>{char}{room.players.map((ghost, ghostIndex) => { const ghostLength = progressUpdates[ghost.id]?.typedLength; if (ghost.id === credentialsRef.current?.playerId || ghostLength !== index) return null; const colors = ["#f472b6", "#a78bfa", "#fbbf24", "#2dd4bf", "#fb923c", "#60a5fa"]; return <span key={ghost.id} title={`${ghost.name} cursor`} className="absolute -top-4 left-0 z-10 whitespace-nowrap rounded px-1 text-[9px] font-bold text-slate-950" style={{ backgroundColor: colors[ghostIndex % colors.length] }}>{ghost.name}</span>; })}</span>; })}</code></pre></div>}
                  {room.status === "racing" && !isSpectator && <textarea ref={inputRef} autoFocus value={typedText} onChange={(e) => onTyping(e.target.value.slice(0, passage.length))} onPaste={(e) => e.preventDefault()} spellCheck={false} autoCapitalize="off" autoCorrect="off" className="field min-h-28 resize-y font-mono text-sm" placeholder="Start typing the passage here…" />}
                  {isSpectator && <p className="rounded-xl bg-sky-400/5 p-3 text-center text-sm text-sky-300">Spectator mode — you're watching this race live.</p>}
                  <div className="space-y-3">
                    {room.players.map((player) => {
                      const live = progressUpdates[player.id];
                      const pct = live?.progress ?? player.progress;
                      return <div key={player.id} className="rounded-xl bg-slate-800/70 p-3"><div className="mb-2 flex items-center justify-between gap-2 text-sm"><span className="font-semibold">{player.name}{player.isHost ? " · HOST" : ""}</span><span className="text-xs text-slate-400">{live?.wpm ?? player.wpm} WPM · {live?.accuracy ?? player.accuracy}%</span></div><div className="relative h-2 overflow-visible rounded-full bg-slate-700"><div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400" style={{ width: `${pct}%` }} />{room.players.map((cursor) => { const cp = progressUpdates[cursor.id]?.progress ?? cursor.progress; return <span key={cursor.id} title={`${cursor.name}: ${cp}%`} className="absolute -top-1.5 h-5 w-0.5 bg-amber-300" style={{ left: `${Math.min(100, cp)}%` }} />; })}</div><div className="mt-1 flex justify-between text-[11px] text-slate-500"><span>{player.connected ? (player.finished || live?.finished ? "Finished" : "Racing") : "Reconnecting…"}</span><span>{pct}%</span></div></div>;
                    })}
                  </div>
                  {results && <div className="mt-5 rounded-2xl border border-emerald-400/20 bg-emerald-400/5 p-4"><h3 className="mb-3 text-lg font-bold">🏆 Race results</h3>{results.map((result) => <div key={result.playerId} className="flex items-center justify-between border-b border-white/5 py-2 text-sm last:border-0"><span>{result.position ? `#${result.position}` : "DNF"} · {result.name}</span><span className="text-slate-300">{result.wpm} WPM · {result.accuracy}%</span></div>)}</div>}
                </div>
              )}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-700/70 pt-4"><span className="text-xs text-slate-500">{notice || "Room updates are synchronized in real time."}</span><button className="btn-secondary text-xs" onClick={leaveRoom}>Leave room</button></div>
              {error && <p role="alert" className="mt-3 text-sm text-rose-300">{error}</p>}
            </section>

            <aside className="space-y-5">
              <section className="panel rounded-3xl p-5"><h3 className="font-bold">Race features</h3><ul className="mt-4 space-y-3 text-sm text-slate-300"><li className="flex gap-2"><span className="text-emerald-400">✓</span> Live progress, WPM and accuracy</li><li className="flex gap-2"><span className="text-emerald-400">✓</span> Server-controlled countdown and finish</li><li className="flex gap-2"><span className="text-emerald-400">✓</span> Throttled typing updates</li><li className="flex gap-2"><span className="text-emerald-400">✓</span> Code passages in 3 languages</li><li className="flex gap-2"><span className="text-emerald-400">✓</span> Spectator and ghost cursor support</li><li className="flex gap-2"><span className="text-emerald-400">✓</span> Reconnection grace period</li></ul></section>
              {room.status !== "waiting" && !isSpectator && <section className="panel rounded-3xl p-5"><h3 className="font-bold">Want to watch?</h3><p className="mt-2 text-sm text-slate-400">Join as a spectator without affecting the race.</p><button className="btn-secondary mt-4 w-full" onClick={spectate}>Join spectator mode</button></section>}
              <section className="panel rounded-3xl p-5"><h3 className="font-bold">How scoring works</h3><p className="mt-2 text-xs leading-6 text-slate-400">WPM is calculated from correctly typed characters divided by five and elapsed minutes. Accuracy is correct characters divided by attempted characters. The server calculates and broadcasts official metrics.</p></section>
            </aside>
          </div>
        )}
        {history.length > 0 && <section className="panel mx-auto mt-6 max-w-5xl rounded-2xl p-5"><h2 className="font-bold">Recent race history</h2><div className="mt-3 grid gap-2 sm:grid-cols-2">{history.slice(0, 6).map((race) => <div key={race.id} className="rounded-xl bg-slate-800/70 p-3"><div className="flex justify-between text-xs text-slate-400"><span>Room {race.roomCode}</span><span>{race.mode}</span></div><p className="mt-2 text-sm text-slate-200">{race.participants.map((p) => `${p.playerName} · ${p.wpm} WPM`).join("  |  ")}</p></div>)}</div></section>}
        <footer className="mt-8 text-center text-xs text-slate-600">TypeRush · Built with Next.js, Node.js and Socket.IO</footer>
      </div>
    </main>
  );
}
