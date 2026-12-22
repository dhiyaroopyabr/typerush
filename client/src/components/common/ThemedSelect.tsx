"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent } from "react";

export interface ThemedSelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface ThemedSelectProps {
  value: string;
  options: ThemedSelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
  placeholder?: string;
  clearable?: boolean;
  onClear?: () => void;
}

export function ThemedSelect({
  value,
  options,
  onChange,
  disabled = false,
  className = "",
  ariaLabel,
  placeholder = "Select an option",
  clearable = false,
  onClear
}: ThemedSelectProps) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<Array<HTMLDivElement | null>>([]);
  const listboxId = `themed-select-${useId().replace(/:/g, "")}`;
  const selectedIndex = options.findIndex((option) => option.value === value);
  const enabledIndices = options.flatMap((option, index) => option.disabled ? [] : [index]);
  const activeOption = options[activeIndex];

  useEffect(() => {
    if (!open) return;
    const initialIndex = enabledIndices.includes(selectedIndex)
      ? selectedIndex
      : enabledIndices[0] ?? -1;
    setActiveIndex(initialIndex);
  }, [open, selectedIndicesKey(enabledIndices), selectedIndex]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [open]);

  useEffect(() => {
    if (open && activeIndex >= 0) {
      optionRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex, open]);

  const moveActive = (direction: number) => {
    if (enabledIndices.length === 0) return;
    const currentPosition = enabledIndices.indexOf(activeIndex);
    const nextPosition = currentPosition < 0
      ? (direction > 0 ? 0 : enabledIndices.length - 1)
      : (currentPosition + direction + enabledIndices.length) % enabledIndices.length;
    setActiveIndex(enabledIndices[nextPosition]);
  };

  const chooseActive = () => {
    if (!activeOption || activeOption.disabled) return;
    onChange(activeOption.value);
    setOpen(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        moveActive(event.key === "ArrowDown" ? 1 : -1);
      }
    } else if (event.key === "Home" && open) {
      event.preventDefault();
      setActiveIndex(enabledIndices[0] ?? -1);
    } else if (event.key === "End" && open) {
      event.preventDefault();
      setActiveIndex(enabledIndices[enabledIndices.length - 1] ?? -1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (open) chooseActive();
      else setOpen(true);
    } else if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={open && activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined}
        disabled={disabled}
        className={`field flex items-center justify-between gap-3 text-left ${
          disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer"
        } ${clearable && selectedIndex >= 0 ? "pr-14" : ""} ${
          selectedIndex < 0 ? "text-ink-muted" : ""
        }`}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={handleKeyDown}
      >
        <span className="min-w-0 truncate">
          {options[selectedIndex]?.label ?? placeholder}
        </span>
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          className={`h-4 w-4 shrink-0 text-ink-muted transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path d="m3.5 6 4.5 4 4.5-4" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" />
        </svg>
      </button>

      {clearable && selectedIndex >= 0 && !disabled && onClear && (
        <button
          type="button"
          aria-label={`Clear ${ariaLabel ?? "selection"}`}
          onClick={onClear}
          className="absolute right-9 top-1/2 z-10 -translate-y-1/2 rounded p-1 text-ink-dim hover:bg-ink/10 hover:text-ink-bright"
        >
          <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5">
            <path d="m4 4 8 8m0-8-8 8" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" />
          </svg>
        </button>
      )}

      {open && (
        <div
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 top-[calc(100%+6px)] z-50 max-h-64 w-full overflow-y-auto rounded-control border border-ink/15 bg-surface p-1 shadow-xl"
        >
          {options.map((option, index) => (
            <div
              key={option.value}
              id={`${listboxId}-option-${index}`}
              ref={(element) => { optionRefs.current[index] = element; }}
              role="option"
              aria-selected={option.value === value}
              aria-disabled={option.disabled || undefined}
              onMouseEnter={() => !option.disabled && setActiveIndex(index)}
              onClick={() => {
                if (option.disabled) return;
                onChange(option.value);
                setOpen(false);
              }}
              className={`cursor-pointer break-words whitespace-normal rounded-[7px] px-3 py-2 text-sm ${
                option.disabled
                  ? "cursor-not-allowed opacity-40"
                  : option.value === value
                    ? "bg-accent text-accent-ink"
                    : index === activeIndex
                      ? "bg-ink/10 text-ink-bright"
                      : "text-ink hover:bg-ink/5 hover:text-ink-bright"
              }`}
            >
              {option.label}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function selectedIndicesKey(indices: number[]) {
  return indices.join(",");
}
