"use client";

import { useState, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";

export default function PlayerRow({
  avatar,
  name,
  meLabel,
  deadLabel,
  sub,
  cells,
  detail,
  columns,
}: {
  avatar: ReactNode;
  name: string;
  meLabel?: string;
  deadLabel?: string;
  sub: ReactNode;
  cells: ReactNode;
  detail: ReactNode;
  columns: number;
}) {
  const [open, setOpen] = useState(Boolean(meLabel));
  const tint = meLabel ? "bg-white/[0.04]" : "";
  return (
    <>
      <tr
        onClick={() => setOpen(!open)}
        className={`cursor-pointer hover:bg-zinc-800/30 transition-colors ${tint}`}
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
                  title={name}
                  className={`truncate ${deadLabel ? "text-zinc-400 line-through decoration-zinc-300 decoration-[1.5px]" : ""}`}
                >
                  {name}
                </span>
                {deadLabel && <span className="sr-only">{deadLabel}</span>}
                <ChevronRight
                  className={`shrink-0 w-3.5 h-3.5 text-muted transition-transform ${open ? "rotate-90" : ""}`}
                />
              </button>
              {/* On the class line, not the name's: a phone's name column has no width to spare. */}
              <div className="flex items-center gap-1.5">
                {meLabel && (
                  <span className="shrink-0 rounded-full bg-zinc-200 px-1.5 text-[11px] leading-4 font-bold text-zinc-900">
                    {meLabel}
                  </span>
                )}
                {sub}
              </div>
            </div>
          </div>
        </th>
        {cells}
      </tr>
      <tr hidden={!open}>
        <td colSpan={columns} className={tint || "bg-white/[0.02]"}>
          {detail}
        </td>
      </tr>
    </>
  );
}
