"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { emitWithAck, socket } from "@/lib/socket";
import type { Credentials, ProgressUpdate } from "@/types/player";
import type {
  GameMode,
  PassageOption,
  PublicRoomSummary,
  RaceHistoryItem,
  RaceType,
  Result,
  RoomConfigUpdate
} from "@/types/race";
import type { AckResponse, Room } from "@/types/room";
import { CREDENTIAL_KEY, SERVER_URL } from "@/utils/constants";

type RoomAckData = {
  room: Room;
  credentials?: { playerId: string; reconnectToken: string };
  spectator?: boolean;
  typedText?: string;
  results?: Result[] | null;
};

interface UseRoomOptions {
  onTypedTextSync: (text: string) => void;
  onRaceStarted: () => void;
}

export function useRoom({ onTypedTextSync, onRaceStarted }: UseRoomOptions) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [room, setRoom] = useState<Room | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [finishCountdown, setFinishCountdown] = useState<number | null>(null);
  const [timeTrialLeft, setTimeTrialLeft] = useState<number | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [results, setResults] = useState<Result[] | null>(null);
  const [progressUpdates, setProgressUpdates] = useState<Record<string, ProgressUpdate>>({});
  const [isSpectator, setIsSpectator] = useState(false);
  const [history, setHistory] = useState<RaceHistoryItem[]>([]);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [passageOptions, setPassageOptions] = useState<PassageOption[]>([]);

  const credentialsRef = useRef<Credentials | null>(null);
  const shouldResumeRef = useRef(false);

  const myPlayer = useMemo(
    () => room?.players.find((p) => p.id === credentialsRef.current?.playerId) ?? null,
    [room]
  );

  const applyRoomResponse = useCallback(
    (response: AckResponse<RoomAckData>) => {
      if (!response.ok || !response.data) {
        throw new Error(response.error?.message || "Request failed.");
      }
      setRoom(response.data.room);
      if (response.data.credentials) {
        const credentials: Credentials = {
          ...response.data.credentials,
          roomCode: response.data.room.code
        };
        credentialsRef.current = credentials;
        localStorage.setItem(CREDENTIAL_KEY, JSON.stringify(credentials));
      }
      if (response.data.spectator) setIsSpectator(true);
      if (typeof response.data.typedText === "string") onTypedTextSync(response.data.typedText);
      if (response.data.results) setResults(response.data.results);
      setError("");
    },
    [onTypedTextSync]
  );

  useEffect(() => {
    const saved = localStorage.getItem(CREDENTIAL_KEY);
    if (saved) {
      try {
        credentialsRef.current = JSON.parse(saved) as Credentials;
        shouldResumeRef.current = true;
      } catch {
        localStorage.removeItem(CREDENTIAL_KEY);
      }
    }
    const queryCode = new URLSearchParams(window.location.search).get("room");
    if (queryCode) setCode(queryCode.toUpperCase());
  }, []);

  const refreshPublicRooms = useCallback(() => {
    fetch(`${SERVER_URL}/api/rooms`)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (payload?.ok && Array.isArray(payload.data)) setPublicRooms(payload.data);
      })
      .catch(() => {
        // Optional lookup; ignore transient network errors.
      });
  }, []);

  useEffect(() => {
    if (room) return;
    refreshPublicRooms();
    const timer = window.setInterval(refreshPublicRooms, 8000);
    return () => window.clearInterval(timer);
  }, [room, refreshPublicRooms]);

  useEffect(() => {
    if (!room || room.status !== "waiting") return;
    const mode = room.modeSelection || room.mode || "english";
    if (mode === "random") {
      setPassageOptions([]);
      return;
    }
    const raceType = room.raceType || "classic";
    fetch(`${SERVER_URL}/api/passages?mode=${encodeURIComponent(mode)}&raceType=${encodeURIComponent(raceType)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (payload?.ok && Array.isArray(payload.data)) setPassageOptions(payload.data);
      })
      .catch(() => setPassageOptions([]));
  }, [room?.mode, room?.modeSelection, room?.raceType, room?.status]);

  const handleSocketConnect = useCallback(async () => {
    if (!shouldResumeRef.current || !credentialsRef.current) return;
    shouldResumeRef.current = false;
    try {
      const response = await emitWithAck<AckResponse<RoomAckData>>("room:resume", {
        playerId: credentialsRef.current.playerId,
        reconnectToken: credentialsRef.current.reconnectToken
      });
      applyRoomResponse(response);
      setNotice("Reconnected to your room.");
    } catch {
      localStorage.removeItem(CREDENTIAL_KEY);
      credentialsRef.current = null;
      setRoom(null);
      setResults(null);
      setProgressUpdates({});
      setIsSpectator(false);
      setCountdown(null);
      setFinishCountdown(null);
      setTimeTrialLeft(null);
      setElapsedMs(0);
      onTypedTextSync("");
      window.history.replaceState({}, "", "/");
      setNotice("Your previous room session is no longer available. Join or create a room.");
    }
  }, [applyRoomResponse, onTypedTextSync]);

  const handleSocketDisconnect = useCallback(() => {
    if (credentialsRef.current) shouldResumeRef.current = true;
  }, []);

  useEffect(() => {
    const onRoomUpdated = (updated: Room) => setRoom(updated);
    const onCountdown = (payload: {
      startAt: number;
      passage: string;
      mode: GameMode;
      raceType?: RaceType;
      durationSeconds?: number;
    }) => {
      const nextRaceType = payload.raceType || "classic";
      setRoom((current) =>
        current
          ? {
              ...current,
              status: "countdown",
              startAt: payload.startAt,
              passage: payload.passage,
              mode: payload.mode,
              raceType: nextRaceType,
              durationSeconds: payload.durationSeconds ?? current.durationSeconds
            }
          : current
      );
      onTypedTextSync("");
      setResults(null);
      setElapsedMs(0);
      setTimeTrialLeft(null);
      setCountdown(Math.max(0, Math.ceil((payload.startAt - Date.now()) / 1000)));
    };
    const onStarted = (payload: {
      startedAt: number;
      raceDeadlineAt?: number | null;
      passage: string;
      mode: GameMode;
      raceType?: RaceType;
      durationSeconds?: number;
    }) => {
      setRoom((current) =>
        current
          ? {
              ...current,
              status: "racing",
              startedAt: payload.startedAt,
              raceDeadlineAt: payload.raceDeadlineAt ?? null,
              passage: payload.passage,
              mode: payload.mode,
              raceType: payload.raceType || current.raceType,
              durationSeconds: payload.durationSeconds ?? current.durationSeconds
            }
          : current
      );
      setCountdown(null);
      onTypedTextSync("");
      setProgressUpdates({});
      onRaceStarted();
    };
    const onProgress = (update: ProgressUpdate) =>
      setProgressUpdates((current) => ({ ...current, [update.playerId]: update }));
    const onFinishWindow = (payload: { playerId: string; name: string; endsAt: number }) => {
      setRoom((current) =>
        current ? { ...current, status: "finish_window", finishWindowEndsAt: payload.endsAt } : current
      );
      setNotice(`${payload.name} finished! The race ends in 60 seconds.`);
    };
    const onPlayerFinished = (payload: { name: string }) => setNotice(`${payload.name} finished!`);
    const onFinished = (payload: { room: Room; results: Result[] }) => {
      setRoom(payload.room);
      setResults(payload.results);
      onTypedTextSync(payload.room.passage || "");
      setCountdown(null);
      setFinishCountdown(null);
      setTimeTrialLeft(null);

      if (payload.results.every((result) => result.outcome === "finished")) {
        setNotice("All players finished — final leaderboard");
      }
    };

    socket.on("room:updated", onRoomUpdated);
    socket.on("race:countdown", onCountdown);
    socket.on("race:started", onStarted);
    socket.on("race:progress", onProgress);
    socket.on("race:finish-window", onFinishWindow);
    socket.on("race:player-finished", onPlayerFinished);
    socket.on("race:finished", onFinished);

    return () => {
      socket.off("room:updated", onRoomUpdated);
      socket.off("race:countdown", onCountdown);
      socket.off("race:started", onStarted);
      socket.off("race:progress", onProgress);
      socket.off("race:finish-window", onFinishWindow);
      socket.off("race:player-finished", onPlayerFinished);
      socket.off("race:finished", onFinished);
    };
  }, [onRaceStarted, onTypedTextSync]);

  useEffect(() => {
    fetch(`${SERVER_URL}/api/races`)
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        if (payload?.ok && Array.isArray(payload.data)) setHistory(payload.data);
      })
      .catch(() => {
        // Race history is optional when PostgreSQL is not configured.
      });
  }, [results]);

  useEffect(() => {
    if (!room?.startAt || room.status !== "countdown") return;
    const timer = window.setInterval(() => {
      setCountdown(Math.max(0, Math.ceil((room.startAt! - Date.now()) / 1000)));
    }, 80);
    return () => window.clearInterval(timer);
  }, [room?.startAt, room?.status]);

  useEffect(() => {
    if (!room?.startedAt || (room.status !== "racing" && room.status !== "finish_window")) return;
    const update = () => {
      const now = Date.now();
      setElapsedMs(Math.max(0, now - room.startedAt!));
      if (room.raceDeadlineAt) {
        setTimeTrialLeft(Math.max(0, Math.ceil((room.raceDeadlineAt - now) / 1000)));
      }
    };
    update();
    const timer = window.setInterval(update, 120);
    return () => window.clearInterval(timer);
  }, [room?.startedAt, room?.raceDeadlineAt, room?.status]);

  useEffect(() => {
    if (!room?.finishWindowEndsAt || room.status !== "finish_window") return;
    const update = () =>
      setFinishCountdown(Math.max(0, Math.ceil((room.finishWindowEndsAt! - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 100);
    return () => window.clearInterval(timer);
  }, [room?.finishWindowEndsAt, room?.status]);

  const requestRoom = useCallback(
    async (event: string, payload: unknown) => {
      setBusy(true);
      setError("");
      try {
        const response = await emitWithAck<AckResponse<RoomAckData>>(event, payload);
        applyRoomResponse(response);
        if ((event === "room:create" || event === "room:join") && response.data?.room.code) {
          window.history.replaceState({}, "", `/play?room=${response.data.room.code}`);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Something went wrong.");
      } finally {
        setBusy(false);
      }
    },
    [applyRoomResponse]
  );

  const createRoom = (connected: boolean) => {
    if (!connected) return setError("Connecting to server. Try again in a moment.");
    void requestRoom("room:create", { playerName: name });
  };

  const joinRoom = (connected: boolean, targetCode?: string) => {
    if (!connected) return setError("Connecting to server. Try again in a moment.");
    void requestRoom("room:join", { playerName: name, roomCode: targetCode || code });
  };

  const spectateRoom = () => {
    void requestRoom("room:spectate", { playerName: name || "Spectator", roomCode: room?.code || code });
  };

  const updateReadyStatus = async (ready: boolean) => {
    try {
      const response = await emitWithAck<AckResponse<{ room: Room }>>("room:ready", { ready });
      if (!response.ok) throw new Error(response.error?.message || "Could not update ready status.");
      if (response.data?.room) setRoom(response.data.room);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update ready status.");
    }
  };

  const configureRoom = async (updates: RoomConfigUpdate) => {
    try {
      const response = await emitWithAck<AckResponse<{ room: Room }>>("room:configure", updates);
      if (!response.ok) throw new Error(response.error?.message || "Could not update room settings.");
      if (response.data?.room) setRoom(response.data.room);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update room settings.");
    }
  };

  const startRace = async () => {
    if (!room) return;
    try {
      const response = await emitWithAck<AckResponse>("race:start", {
        mode: room.modeSelection || room.mode,
        raceType: room.raceType,
        durationSeconds: room.durationSeconds,
        passageIndex: room.passageIndex
      });
      if (!response.ok) throw new Error(response.error?.message || "Could not start race.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start race.");
    }
  };

  const leaveRoom = async () => {
    try {
      await emitWithAck("room:leave", {});
    } catch {
      // Local cleanup still proceeds if the server is unreachable.
    }
    localStorage.removeItem(CREDENTIAL_KEY);
    credentialsRef.current = null;
    setRoom(null);
    setResults(null);
    onTypedTextSync("");
    setProgressUpdates({});
    setIsSpectator(false);
    setCountdown(null);
    setFinishCountdown(null);
    setTimeTrialLeft(null);
    setElapsedMs(0);
    window.history.replaceState({}, "", "/");
  };

  const copyInvite = async () => {
    if (!room) return;
    const link = `${window.location.origin}/play?room=${room.code}`;
    try {
      await navigator.clipboard.writeText(link);
      setNotice("Invite link copied!");
    } catch {
      setNotice(`Share this link: ${link}`);
    }
  };

  return {
    name,
    setName,
    code,
    setCode,
    room,
    error,
    notice,
    busy,
    countdown,
    finishCountdown,
    timeTrialLeft,
    elapsedMs,
    results,
    progressUpdates,
    isSpectator,
    history,
    publicRooms,
    passageOptions,
    myPlayer,
    handleSocketConnect,
    handleSocketDisconnect,
    createRoom,
    joinRoom,
    spectateRoom,
    updateReadyStatus,
    configureRoom,
    startRace,
    leaveRoom,
    copyInvite
  };
}
