import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { useTranslations } from "next-intl";
import {
  TriangleAlert,
  Sword,
  BowArrow,
  Shield,
  EighthNote,
  Zap,
  WandSparkles,
  Pickaxe,
  Ghost,
  Crosshair,
  User,
  type LucideIcon,
} from "lucide-react";
import {
  getMatch,
  parsePage,
  parseSearch,
  parseSessionKey,
  formatDuration,
  formatDate,
  formatElapsed,
  formatTimeRange,
  getHeadUrl,
  type MatchPlayer,
  type SearchParams,
} from "@/lib/api";
import { localeAlternates, ogLocale } from "@/i18n/routing";
import {
  PANEL,
  Page,
  StatusMessage,
  BackLink,
  Hero,
  WinnerMark,
  listHref,
  sessionHref,
  sidesOf,
} from "../../ui";
import Flow from "./flow";
import PlayerRow from "./player-row";

type Props = {
  params: Promise<{ locale: string; id: string }>;
  searchParams: Promise<SearchParams>;
};

const CLASSES: Record<string, { color: string; icon: LucideIcon }> = {
  Diamond: { color: "text-cyan-300", icon: Sword },
  Archer: { color: "text-green-400", icon: BowArrow },
  Bard: { color: "text-yellow-400", icon: EighthNote },
  Rogue: { color: "text-purple-400", icon: Zap },
  Mage: { color: "text-orange-400", icon: WandSparkles },
  Miner: { color: "text-stone-400", icon: Pickaxe },
  Ghost: { color: "text-zinc-400", icon: Ghost },
  Hunter: { color: "text-teal-400", icon: Crosshair },
  Paladin: { color: "text-indigo-300", icon: Shield },
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const t = await getTranslations("dealmeter");
  let match;
  try {
    match = await getMatch(id);
  } catch {
    return { title: t("matchTitle") };
  }
  if (!match) notFound();
  const title = `Pray - ${match.team1_name} vs ${match.team2_name} (${match.team1_kills}:${match.team2_kills})`;
  return {
    title,
    description: t("description"),
    alternates: localeAlternates(`/dealmeter/match/${encodeURIComponent(match.id)}`, locale),
    openGraph: { title, locale: ogLocale(locale) },
  };
}

export default async function MatchDetailPage({ params, searchParams }: Props) {
  const { locale, id } = await params;
  const t = await getTranslations("dealmeter");
  const td = await getTranslations("duration");
  const q = await searchParams;
  const origin = { search: parseSearch(q), page: parsePage(q) };
  const key = parseSessionKey(q);
  const back = key
    ? { href: sessionHref(key, origin), label: t("backToSeries") }
    : { href: listHref(origin.search, origin.page), label: t("backToList") };

  let match;
  try {
    match = await getMatch(id);
  } catch (e) {
    console.error("match fetch failed", e);
    return (
      <StatusMessage
        icon={TriangleAlert}
        message={t("loadError")}
        backLabel={back.label}
        backHref={back.href}
      />
    );
  }

  if (!match) notFound();

  const sides = sidesOf(match);
  const players = [...match.team1_players, ...match.team2_players];
  const topDamage = Math.max(1, ...players.map((p) => p.damage));
  const diedAt = new Map(
    match.events.flatMap((e) =>
      e.target_uuid
        ? [[e.target_uuid, formatElapsed(match.started_at, e.event_time)] as const]
        : [],
    ),
  );

  return (
    <Page>
      <div className="mb-6 sm:mb-8">
        <BackLink href={back.href} label={back.label} />
      </div>

      <Hero
        meta={
          <>
            <span className="break-all">#{match.id}</span>
            <span title={formatDate(match.ended_at, locale)}>
              {formatTimeRange(match.started_at, match.ended_at, locale)}
            </span>
            <span>{formatDuration(match.duration_ms, td)}</span>
            {match.world_name && <span>{match.world_name}</span>}
          </>
        }
        sides={sides}
      />

      <Flow match={match} />

      <div className="grid grid-cols-1 min-[1100px]:grid-cols-2 gap-4 sm:gap-5">
        <TeamPanel
          teamName={match.team1_name}
          players={match.team1_players}
          won={sides[0].won}
          team={1}
          topDamage={topDamage}
          diedAt={diedAt}
        />
        <TeamPanel
          teamName={match.team2_name}
          players={match.team2_players}
          won={sides[1].won}
          team={2}
          topDamage={topDamage}
          diedAt={diedAt}
        />
      </div>
    </Page>
  );
}

const CELL = "py-2.5 px-1 sm:px-2 text-right text-[13px] sm:text-sm";
const whole = (n: number | null) => (n === null ? "—" : Math.round(n));

// Six columns fit a phone without scrolling; the other six stats open under a player's row.
function TeamPanel({
  teamName,
  players,
  won,
  team,
  topDamage,
  diedAt,
}: {
  teamName: string;
  players: MatchPlayer[];
  won: boolean;
  team: 1 | 2;
  /** The match's highest damage, which every damage bar is measured against. */
  topDamage: number;
  diedAt: Map<string, string>;
}) {
  const t = useTranslations("dealmeter");
  const tc = useTranslations("classLabels");
  const [accentColor, accentBorder, accentBg, accentBar] =
    team === 1
      ? ["text-team-1", "border-team-1/20", "bg-team-1/5", "bg-team-1"]
      : ["text-team-2", "border-team-2/20", "bg-team-2/5", "bg-team-2"];
  const totalDamage = players.reduce((sum, p) => sum + Math.round(p.damage), 0);
  const totalPots = players.reduce((sum, p) => sum + p.splash_heal, 0);
  const columns = ["player", "kills", "deaths", "damage", "taken", "pots"] as const;

  return (
    <section className={`${PANEL} overflow-hidden`}>
      <div
        className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 sm:px-4.5 py-3.5 border-b ${accentBorder} ${accentBg}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <h2 className={`text-[17px] font-bold truncate ${accentColor}`}>{teamName}</h2>
          {won && <WinnerMark hero />}
        </div>
        <div className="flex gap-4.5 text-[13px] text-muted tabular-nums">
          <span>
            {t("damage")} <b className="text-zinc-100">{totalDamage.toLocaleString()}</b>
          </span>
          <span>
            {t("pots")} <b className="text-pink-400">{totalPots.toLocaleString()}</b>
          </span>
        </div>
      </div>

      <div className="px-1 sm:px-2">
        <table className="w-full table-fixed tabular-nums">
          <caption className="sr-only">{teamName}</caption>
          <colgroup>
            <col className="w-[38%] sm:w-[28%]" />
            <col className="w-[9%]" />
            <col className="w-[14%] sm:w-[12%]" />
            <col className="w-[13%] sm:w-[25%]" />
            <col className="w-[13%]" />
            <col className="w-[13%]" />
          </colgroup>
          <thead>
            <tr className="text-xs text-muted">
              {columns.map((key) => (
                <th
                  key={key}
                  scope="col"
                  className="py-2.5 px-1 sm:px-2 text-right first:text-left font-medium break-keep sm:whitespace-nowrap"
                >
                  {t(key)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="[&>tr]:border-t [&>tr]:border-zinc-800">
            {players.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-5 py-12 text-center text-muted text-sm">
                  {t("noPlayers")}
                </td>
              </tr>
            )}
            {players.map((p) => {
              const known = Object.hasOwn(CLASSES, p.class_name);
              const cls = known ? CLASSES[p.class_name] : { color: "text-zinc-500", icon: User };
              // A death no enemy is credited with (a fall, lava) leaves no event, so no time.
              const died =
                p.deaths > 1 ? p.deaths : p.deaths ? (diedAt.get(p.player_uuid) ?? "—") : null;
              return (
                <PlayerRow
                  key={p.id}
                  columns={columns.length}
                  name={p.player_name}
                  avatar={
                    // Empty-alt image renders nothing on failure, revealing the icon behind it.
                    <div className="relative shrink-0 w-7 h-7 sm:w-8 sm:h-8 rounded-md bg-zinc-800 overflow-hidden">
                      <User className="absolute inset-0 m-auto w-4 h-4 text-zinc-600" />
                      <img
                        src={getHeadUrl(p.player_uuid)}
                        alt=""
                        width={32}
                        height={32}
                        loading="lazy"
                        decoding="async"
                        className="relative w-full h-full"
                      />
                    </div>
                  }
                  sub={
                    <div className={`flex items-center gap-1 text-[11px] ${cls.color}`}>
                      <cls.icon className="shrink-0 w-3 h-3" aria-hidden />
                      <span className="truncate">{known ? tc(p.class_name) : p.class_name}</span>
                    </div>
                  }
                  cells={
                    <>
                      <td className={`${CELL} font-bold ${p.kills ? "" : "text-muted"}`}>
                        {p.kills}
                      </td>
                      <td className={`${CELL} ${died ? "text-muted" : "text-green-400"}`}>
                        {died ?? t("alive")}
                      </td>
                      <td className={CELL}>
                        <div className="flex items-center justify-end gap-2.5">
                          <div className="max-sm:hidden flex-1 h-1.5 rounded-full bg-zinc-800">
                            <div
                              className={`h-full rounded-full ${accentBar}`}
                              style={{ width: `${(p.damage / topDamage) * 100}%` }}
                            />
                          </div>
                          <span className="sm:min-w-9 font-bold">{whole(p.damage)}</span>
                        </div>
                      </td>
                      <td className={CELL}>{whole(p.damage_taken)}</td>
                      <td className={`${CELL} font-bold text-pink-400`}>{whole(p.splash_heal)}</td>
                    </>
                  }
                  detail={
                    <dl className="grid grid-cols-3 sm:grid-cols-6 gap-x-2 gap-y-2.5 px-2 pt-2.5 pb-3 sm:pl-12.5">
                      {(
                        [
                          ["hits", p.melee_hits, ""],
                          ["bow", p.bow_shots, ""],
                          ["tag", p.archer_tags, "text-green-400"],
                          ["selfHeal", p.self_heal, "text-pink-400"],
                          ["allyHeal", p.ally_heal, "text-pink-400"],
                          ["enemyHeal", p.enemy_heal, "text-muted"],
                        ] as const
                      ).map(([key, value, color]) => (
                        <div key={key}>
                          <dt className="text-[11px] text-muted">{t(key)}</dt>
                          <dd className={`text-base font-bold ${color}`}>{whole(value)}</dd>
                        </div>
                      ))}
                    </dl>
                  }
                />
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
