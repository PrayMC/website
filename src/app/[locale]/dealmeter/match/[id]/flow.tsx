import { useTranslations } from "next-intl";
import { formatDuration, type MatchDetail } from "@/lib/api";
import { PANEL } from "../../ui";
import Markers, { type Mark } from "./markers";

const TEAM = { 1: "text-team-1", 2: "text-team-2" } as const;

export default function Flow({ match }: { match: MatchDetail }) {
  const t = useTranslations("dealmeter");
  const td = useTranslations("duration");
  const frame = `${PANEL} px-4 sm:px-4.5 pt-4 pb-3.5 mt-4 sm:mt-5`;
  const title = <h2 className="text-[15px] font-bold text-zinc-300">{t("timeline")}</h2>;
  const startMs = Date.parse(match.started_at);
  const teams = [match.team1_players, match.team2_players];
  const names = [match.team1_name, match.team2_name];
  const side = new Map(
    teams.flatMap((players, i) => players.map((p) => [p.player_uuid, (i + 1) as 1 | 2] as const)),
  );
  const tone = (uuid: string | null) => (uuid && TEAM[side.get(uuid)!]) || "text-zinc-300";
  const offset = (iso: string) => Math.max(0, Date.parse(iso) - startMs) || 0;
  const span = Math.max(
    1,
    Number(match.duration_ms) || 0,
    ...match.events.map((e) => offset(e.event_time)),
  );
  const top = Math.max(1, ...teams.map((players) => players.length));
  // The axis stops a step below the fewest players any team got down to: below that it stays empty.
  const lost = Map.groupBy(match.events, (e) => side.get(e.target_uuid ?? ""));
  const bottom = Math.max(
    0,
    Math.min(
      ...teams.map((players, i) => players.length - (lost.get((i + 1) as 1 | 2)?.length ?? 0)),
    ) - 1,
  );
  const y = (alive: number) => ((top - alive) / (top - bottom)) * 100;

  const alive = teams.map((players) => players.length);
  const lines = alive.map((n) => `M0 ${y(n)}`);
  // Deaths no enemy is credited with leave no event, and a second death would count a player twice;
  // either way the kills alone can't say who was left, so the card leaves the count out.
  const kills = Map.groupBy(match.events, (e) => e.target_uuid);
  const exact = teams
    .flat()
    .every((p) => p.deaths <= 1 && p.deaths === (kills.get(p.player_uuid)?.length ?? 0));
  const marks: (Mark & { name: string })[] = [];
  for (const e of match.events) {
    const team = e.target_uuid && side.get(e.target_uuid);
    if (!team) continue;
    const x = (offset(e.event_time) / span) * 100;
    alive[team - 1] = Math.max(0, alive[team - 1] - 1);
    lines[team - 1] += ` H${x} V${y(alive[team - 1])}`;
    const actor = e.actor_name ?? t("unknownPlayer");
    const target = e.target_name ?? t("unknownPlayer");
    const clock = formatDuration(offset(e.event_time), td);
    marks.push({
      id: e.id,
      x,
      y: y(alive[team - 1]),
      dx: 0,
      team,
      name: target,
      label: `${clock} ${t.markup("killEvent", { actor, target, a: (name) => name, v: (name) => name })}${e.weapon ? ` (${e.weapon})` : ""}`,
      card: (
        <div className="flex flex-col gap-1 bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-2.5">
          <div className="text-sm text-zinc-100">
            {t.rich("killEvent", {
              actor,
              target,
              a: (name) => <b className={tone(e.actor_uuid)}>{name}</b>,
              v: (name) => <b className={TEAM[team]}>{name}</b>,
            })}
          </div>
          <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs tabular-nums">
            <dt className="text-muted">{t("killTime")}</dt>
            <dd>{t("sinceStart", { time: clock })}</dd>
            <dt className="text-muted">{t("weapon")}</dt>
            <dd>{e.weapon || "—"}</dd>
            {exact && (
              <>
                <dt className="text-muted">{t("remaining")}</dt>
                <dd>
                  <span className="text-team-1">
                    {names[0]} {alive[0]}
                  </span>
                  <span className="text-muted"> vs </span>
                  <span className="text-team-2">
                    {names[1]} {alive[1]}
                  </span>
                </dd>
              </>
            )}
          </dl>
        </div>
      ),
    });
  }
  if (marks.length === 0)
    return (
      <section data-flow className={frame}>
        {title}
        <p className="mt-1.5 text-sm text-muted">{t("noKills")}</p>
      </section>
    );
  // Both teams' skulls on one spot (a trade) would stack, so they step apart: the earlier one left.
  for (const m of marks) {
    const o = marks.find((o) => o.team !== m.team && o.y === m.y && Math.abs(o.x - m.x) < 6);
    if (o) m.dx = m.x < o.x || (m.x === o.x && m.team === 1) ? -14 : 14;
  }

  // The smallest "nice" step that keeps the axis to `most` labels; the end gets its own, so ticks stop
  // short of it. Phones get fewer: "N분 N초" labels are ~50px wide on a ~270px plot.
  const axis = (most: number, room: number) => {
    const step =
      ([15, 30, 60, 120, 300, 600, 1800, 3600].find((s) => span / (s * 1000) <= most) ?? 7200) *
      1000;
    const ticks = Array.from({ length: Math.ceil(span / step) }, (_, i) => i * step);
    return [...ticks.filter((ms) => ms / span < room), span];
  };
  const [wide, narrow] = [axis(6, 0.8), axis(3, 0.7)];
  const levels = Array.from({ length: top - bottom + 1 }, (_, i) => bottom + i).filter(
    (n) => (n - bottom) % Math.ceil((top - bottom) / 8) === 0 || n === top,
  );

  return (
    <section data-flow className={frame}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        {title}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          {names.map((name, i) => (
            <span key={i} className="inline-flex items-center gap-1.5">
              <span className={`w-4 h-[3px] rounded-full ${i ? "bg-team-2" : "bg-team-1"}`} />
              {name}
            </span>
          ))}
        </div>
      </div>
      <Markers marks={marks}>
        <span className="absolute right-full bottom-full mr-3 mb-3 whitespace-nowrap">
          {t("alive")}
        </span>
        {levels.map((n) => (
          <div
            key={n}
            className="absolute inset-x-0 border-t border-zinc-800"
            style={{ top: `${y(n)}%` }}
          >
            <span className="absolute right-full mr-3 -translate-y-1/2">{n}</span>
          </div>
        ))}
        {[...new Set([...wide, ...narrow])].map((ms) => (
          <span
            key={ms}
            className={`absolute top-full mt-2.5 -translate-x-1/2 whitespace-nowrap ${narrow.includes(ms) ? "" : "max-sm:hidden"} ${wide.includes(ms) ? "" : "sm:hidden"}`}
            style={{ left: `${(ms / span) * 100}%` }}
          >
            {formatDuration(ms, td)}
          </span>
        ))}
        {/* Nudged apart so two teams on the same count don't hide each other. */}
        {lines.map((d, i) => (
          <svg
            key={i}
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className={`absolute inset-0 size-full overflow-visible ${i ? "translate-y-0.5 text-team-2" : "-translate-y-0.5 text-team-1"}`}
            aria-hidden
          >
            <path
              d={`${d} H100`}
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        ))}
        {/* A name sits level with its skull on the left, where the team's line never runs. A trade's later
            skull, or one near the left edge, takes the right; past 80% both go left, one a line higher. */}
        {marks.map((m) => {
          const right = (m.dx > 0 || m.x < 20) && m.x <= 80;
          const gap = `${18 + Math.abs(m.dx)}px`;
          return (
            <span
              key={m.id}
              className={`max-sm:hidden absolute -translate-y-1/2 px-1 rounded bg-zinc-900 font-semibold whitespace-nowrap ${TEAM[m.team]}`}
              style={{
                ...(right
                  ? { left: `calc(${m.x}% + ${gap})` }
                  : { right: `calc(${100 - m.x}% + ${gap})` }),
                top: `calc(${m.y}% - ${m.dx > 0 && !right ? 16 : 0}px)`,
              }}
              aria-hidden
            >
              {m.name}
            </span>
          );
        })}
      </Markers>
    </section>
  );
}
