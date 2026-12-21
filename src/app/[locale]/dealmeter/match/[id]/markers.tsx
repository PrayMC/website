"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Skull } from "lucide-react";

export interface Mark {
  id: number;
  /** Percent of the plot, from its left and top edges. */
  x: number;
  y: number;
  /** Pixels the skull is moved off its spot to clear another one. */
  dx: number;
  team: 1 | 2;
  label: string;
  card: ReactNode;
}

const TONE = {
  1: ["border-team-1", "bg-team-1 text-zinc-950"],
  2: ["border-team-2", "bg-team-2 text-zinc-950"],
};

export default function Markers({ marks, children }: { marks: Mark[]; children: ReactNode }) {
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const open = hover ?? pinned;
  const mark = open === null ? null : marks[open];
  const outside = (target: EventTarget | null) =>
    !(target instanceof Element && target.closest("[data-flow]"));
  useEffect(() => {
    if (pinned === null) return;
    const close = (e: PointerEvent) => outside(e.target) && setPinned(null);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [pinned]);
  // The card covers the plot, so Esc closes it without moving the pointer or focus (WCAG 1.4.13).
  useEffect(() => {
    if (open === null) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setHover(null);
      setPinned(null);
    };
    document.addEventListener("keydown", esc);
    return () => document.removeEventListener("keydown", esc);
  }, [open]);
  return (
    <div className="pt-9 pl-7 pr-4 pb-8 text-xs text-muted tabular-nums">
      <div className="relative h-44">
        {children}
        {marks.map((m, i) => (
          <button
            key={m.id}
            type="button"
            aria-label={m.label}
            aria-pressed={pinned === i}
            onClick={() => setPinned(i)}
            onFocus={() => setPinned(i)}
            // Tabbing out of the panel; a press is the document listener's to judge.
            onBlur={(e) => e.relatedTarget && outside(e.relatedTarget) && setPinned(null)}
            // Touch has no hover: its made-up mouse events would fight the tap.
            onPointerEnter={(e) => e.pointerType === "mouse" && setHover(i)}
            onPointerLeave={(e) => e.pointerType === "mouse" && setHover(null)}
            // The pseudo-element widens the 28px skull to a 44px touch target.
            className={`absolute size-7 -translate-1/2 rounded-full border-2 flex items-center justify-center cursor-pointer after:absolute after:-inset-2 ${TONE[m.team][0]} ${open === i ? TONE[m.team][1] : "bg-zinc-900 text-zinc-100"}`}
            style={{ left: `calc(${m.x}% + ${m.dx}px)`, top: `${m.y}%` }}
          >
            <Skull className="size-4" />
          </button>
        ))}
        {mark && (
          <div
            className={`absolute z-10 rounded-lg shadow-[0_8px_24px_rgb(0_0_0/0.5)] max-sm:-left-7 max-sm:-right-4 max-sm:top-[calc(100%+2.25rem)] sm:w-60 sm:pointer-events-none ${
              mark.x > 50 ? "sm:right-[calc(100%-var(--x)+22px)]" : "sm:left-[calc(var(--x)+22px)]"
            } ${mark.y > 50 ? "sm:bottom-0" : "sm:top-0"}`}
            style={{ "--x": `calc(${mark.x}% + ${mark.dx}px)` } as CSSProperties}
          >
            {mark.card}
          </div>
        )}
      </div>
    </div>
  );
}
