"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { socket } from "@/lib/socket";
import { hasCompletedPassage } from "@/utils/typingWords";

const THROTTLE_MS = 120;
const MAX_TYPING_LENGTH_MULTIPLIER = 2;
const MIN_EXTRA_TYPING_LENGTH = 32;

type KeystrokeEvent = { type: "insert"; value: string } | { type: "backspace" };

export function useTyping(passage: string) {
  const [typedText, setTypedText] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastSentAt = useRef(0);
  const pendingText = useRef("");
  const currentText = useRef("");
  const pendingKeystrokes = useRef<KeystrokeEvent[]>([]);
  const flushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const emitPending = useCallback(() => {
    socket.emit("race:typing", {
      typedText: pendingText.current,
      keystrokes: pendingKeystrokes.current.splice(0)
    });
  }, []);

  useEffect(() => {
    return () => {
      if (flushTimer.current) {
        clearTimeout(flushTimer.current);
        flushTimer.current = null;
      }
    };
  }, []);

  const sendTyping = useCallback((value: string, force = false) => {
    pendingText.current = value;
    const now = Date.now();
    const remaining = THROTTLE_MS - (now - lastSentAt.current);

    if (!force && remaining > 0) {
      if (!flushTimer.current) {
        flushTimer.current = setTimeout(() => {
          flushTimer.current = null;
          lastSentAt.current = Date.now();
          emitPending();
        }, remaining);
      }
      return;
    }

    if (flushTimer.current) {
      clearTimeout(flushTimer.current);
      flushTimer.current = null;
    }
    lastSentAt.current = now;
    emitPending();
  }, [emitPending]);

  const handleTyping = useCallback(
    (value: string) => {
      const maxLength = Math.max(
        passage.length * MAX_TYPING_LENGTH_MULTIPLIER,
        passage.length + MIN_EXTRA_TYPING_LENGTH
      );
      if (value.length > maxLength) return;

      const previous = currentText.current;
      if (value.startsWith(previous)) {
        for (const character of value.slice(previous.length)) {
          pendingKeystrokes.current.push({ type: "insert", value: character });
        }
      } else if (previous.startsWith(value)) {
        for (let index = value.length; index < previous.length; index += 1) {
          pendingKeystrokes.current.push({ type: "backspace" });
        }
      } else {
        return;
      }

      currentText.current = value;
      setTypedText(value);
      sendTyping(value, hasCompletedPassage(value, passage));
    },
    [passage, sendTyping]
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLTextAreaElement>) => {
      const input = event.currentTarget;
      const atEnd =
        input.selectionStart === input.value.length &&
        input.selectionEnd === input.value.length;
      if (["ArrowLeft", "ArrowUp", "Home", "PageUp"].includes(event.key)) {
        event.preventDefault();
        input.setSelectionRange(input.value.length, input.value.length);
        return;
      }
      const isEditingKey =
        event.key.length === 1 || event.key === "Backspace" || event.key === "Delete";

      if (event.key === "Tab") {
        event.preventDefault();
        handleTyping(`${currentText.current}\t`);
        return;
      }

      if (
        (event.ctrlKey || event.metaKey) &&
        ["a", "backspace", "delete", "v", "x", "z"].includes(event.key.toLowerCase())
      ) {
        event.preventDefault();
        return;
      }

      if (isEditingKey && !atEnd) {
        event.preventDefault();
        input.setSelectionRange(input.value.length, input.value.length);
        return;
      }

      if (event.key === "Backspace" && /\s$/.test(currentText.current)) {
        event.preventDefault();
      } else if (event.key === "Delete") {
        event.preventDefault();
      }
    },
    [handleTyping]
  );

  const resetTyping = useCallback((nextText = "") => {
    if (flushTimer.current) {
      clearTimeout(flushTimer.current);
      flushTimer.current = null;
    }
    currentText.current = nextText;
    pendingText.current = nextText;
    pendingKeystrokes.current = [];
    setTypedText(nextText);
  }, []);

  const focusInput = useCallback(() => {
    inputRef.current?.focus();
  }, []);

  return {
    typedText,
    setTypedText,
    inputRef,
    handleTyping,
    handleKeyDown,
    resetTyping,
    focusInput
  };
}
