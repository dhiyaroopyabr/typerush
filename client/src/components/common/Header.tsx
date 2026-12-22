"use client";

import { KeyboardIcon } from "./Icons";

export function Header() {
  return (
    <header
      className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-ink/10 pb-5"
    >
      <div className="flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-accent/15 text-accent">
          <KeyboardIcon width={22} height={22} />
        </div>
        <div>
          <h1 className="font-mono text-2xl font-bold tracking-tight text-ink-bright sm:text-[1.7rem]">
            type<span className="text-accent">rush</span>
          </h1>
          <p className="text-xs text-ink-muted">real-time multiplayer typing</p>
        </div>
      </div>

    </header>
  );
}
