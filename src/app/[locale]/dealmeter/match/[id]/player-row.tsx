"use client";

import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

export default function PlayerRow({
  avatar,
  name,
  deadLabel,
  sub,
  cells,
  detail,
  columns,
}: {
  avatar: ReactNode;
  name: string;
  deadLabel?: string;
  sub: ReactNode;
  cells: ReactNode;
  detail: ReactNode;
  columns: number;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <tr
        onClick={() => setOpen(!open)}
        className="cursor-pointer hover:bg-zinc-800/30 transition-colors"
      >
        <th scope="row" className="py-2.5 px-1 sm:px-2 text-left font-normal">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            {avatar}
            <div className="min-w-0">
              {/* The button gives keyboards the row's toggle; its click bubbles to the row. */}
              <button
                type="button"
                aria-expanded={open}
                className="flex items-center gap-1 max-w-full text-sm font-semibold text-zinc-200 cursor-pointer"
              >
                <span
                  className={`truncate ${deadLabel ? "relative text-zinc-400 after:absolute after:inset-x-0 after:top-1/2 after:h-[1.5px] after:-translate-y-1/2 after:bg-zinc-300" : ""}`}
                >
                  {name}
                </span>
                {deadLabel && <span className="sr-only">{deadLabel}</span>}
                <ChevronRight
                  className={`shrink-0 w-3.5 h-3.5 text-muted transition-transform ${open ? "rotate-90" : ""}`}
                />
              </button>
              {sub}
            </div>
          </div>
        </th>
        {cells}
      </tr>
      <tr hidden={!open}>
        <td colSpan={columns} className="bg-white/[0.02]">
          {detail}
        </td>
      </tr>
    </>
  );
}
