"use client";

import { useEffect, useState } from "react";

interface TypingAnimationProps {
  text: string;
  duration?: number;
  className?: string;
  id?: string;
}

export function TypingAnimation({
  text,
  duration = 200,
  className = "",
  id
}: TypingAnimationProps) {
  const [displayedText, setDisplayedText] = useState("");

  useEffect(() => {
    setDisplayedText("");
    if (!text) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplayedText(text);
      return;
    }

    let index = 0;
    const timer = window.setInterval(() => {
      index += 1;
      setDisplayedText(text.substring(0, index));
      if (index >= text.length) window.clearInterval(timer);
    }, duration);

    return () => window.clearInterval(timer);
  }, [duration, text]);

  return (
    <h1 id={id} className={`landing-title ${className}`} aria-label={text}>
      <span className="landing-title-reserve" aria-hidden="true">{text}</span>
      <span className="landing-title-content" aria-hidden="true">
        <span className="landing-title-text">{displayedText}</span>
        <span className="landing-caret" />
      </span>
    </h1>
  );
}
