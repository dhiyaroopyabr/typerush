"use client";

import { createContext, useCallback, useContext, useRef } from "react";
import { useRoom } from "@/hooks/useRoom";
import { useSocket } from "@/hooks/useSocket";
import { useTyping } from "@/hooks/useTyping";

type TypeRushContextValue = {
  roomState: ReturnType<typeof useRoom>;
  connected: boolean;
  typing: ReturnType<typeof useTyping>;
  typingActive: boolean;
};

const TypeRushContext = createContext<TypeRushContextValue | null>(null);

export function TypeRushProvider({ children }: { children: React.ReactNode }) {
  const focusInputRef = useRef<() => void>(() => {});
  const resetTypingRef = useRef<(text: string) => void>(() => {});

  const onTypedTextSync = useCallback((text: string) => {
    resetTypingRef.current(text);
  }, []);

  const onRaceStarted = useCallback(() => {
    focusInputRef.current();
  }, []);

  const roomState = useRoom({ onTypedTextSync, onRaceStarted });
  const { connected } = useSocket(
    roomState.handleSocketConnect,
    roomState.handleSocketDisconnect
  );
  const typing = useTyping(roomState.room?.passage || "");

  resetTypingRef.current = typing.resetTyping;
  focusInputRef.current = typing.focusInput;

  const typingActive =
    (roomState.room?.status === "racing" || roomState.room?.status === "finish_window") &&
    !roomState.isSpectator &&
    !roomState.myPlayer?.finished &&
    !roomState.results;

  return (
    <TypeRushContext.Provider value={{ roomState, connected, typing, typingActive }}>
      {children}
    </TypeRushContext.Provider>
  );
}

export function useTypeRush() {
  const context = useContext(TypeRushContext);
  if (!context) {
    throw new Error("useTypeRush must be used within a TypeRushProvider.");
  }
  return context;
}
