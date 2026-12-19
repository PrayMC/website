import { useLocale, useTranslations } from "next-intl";
import { type ComponentProps, type ReactNode } from "react";
import { ArrowLeft, ChevronRight, Trophy, type LucideIcon } from "lucide-react";
import { Link } from "@/i18n/routing";
import {
  getWinners,
  formatClock,
  formatDuration,
  type MatchSummary,
  type MatchSession,
  type SessionKey,
} from "@/lib/api";

export const PAGE_SIZE = 15;

export function Page({ children }: { children: ReactNode }) {
  return <main className="page-frame pt-8 sm:pt-10 pb-4 sm:pb-6">{children}</main>;
}

interface Origin {
  search: string;
  page: number;
  session?: SessionKey;
}

function withOrigin(q: URLSearchParams, { search, page }: Origin) {
  if (search) q.set("search", search);
  if (page > 1) q.set("page", String(page));
  const s = q.toString();
  return s ? `?${s}` : "";
}

export function listHref(search: string, page: number) {
  return `/dealmeter${withOrigin(new URLSearchParams(), { search, page })}`;
}

export function sessionHref(key: SessionKey, origin: Origin) {
  return `/dealmeter/session${withOrigin(new URLSearchParams({ ...key }), origin)}`;
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 pointer-coarse:py-3 pointer-coarse:-my-3 text-sm text-zinc-400 hover:text-zinc-100 transition-colors"
    >
      <ArrowLeft className="w-4 h-4" />
      {label}
    </Link>
  );
}

// Same inline-flex box as BackLink, so its row gets the same (strut-padded) line height.
export function BackLinkSkeleton() {
  return (
    <span className="inline-flex items-center h-5">
      <span className="h-4 w-16 bg-zinc-800 rounded" />
    </span>
  );
}

export function StatusBody({
  icon: Icon,
  message,
  backLabel,
  backHref = "/dealmeter",
  heading,
}: {
  icon: LucideIcon;
  message: string;
  backLabel?: string;
  backHref?: string;
  heading?: boolean;
}) {
  const Message = heading ? "h1" : "p";
  return (
    <div className="flex flex-col items-center justify-center py-24 text-muted">
      <Icon className="w-12 h-12 mb-4 text-zinc-700" />
      <Message className="text-base">{message}</Message>
      {backLabel && (
        <div className="mt-4">
          <BackLink href={backHref} label={backLabel} />
        </div>
      )}
    </div>
  );
}

export function StatusMessage(props: ComponentProps<typeof StatusBody>) {
  return (
    <Page>
      <StatusBody {...props} heading />
    </Page>
  );
}

export const PANEL = "bg-zinc-900 border border-zinc-800 rounded-xl";

// A draw keeps both sides at zinc-300 so neither looks like the loser.
const resultTone = (won: boolean, draw: boolean) =>
  draw ? "text-zinc-300" : won ? "text-white" : "text-muted";

const scoreTone = (won: boolean, draw: boolean, accent: string) =>
  won || draw ? accent : "text-muted";

/** One team's end of a scoreboard. */
interface Side {
  name: string;
  score: number;
  won: boolean;
}

/** A match's two sides; `leftTeam` goes first, so a series reads down one column per team. */
export function sidesOf(match: MatchSummary, leftTeam?: string): [Side, Side] {
  const { team1Won, team2Won } = getWinners(match);
  const sides: [Side, Side] = [
    { name: match.team1_name, score: match.team1_kills, won: team1Won },
    { name: match.team2_name, score: match.team2_kills, won: team2Won },
  ];
  if (leftTeam && match.team2_name.toLowerCase() === leftTeam.toLowerCase()) sides.reverse();
  return sides;
}

export function sessionSides(session: MatchSession): [Side, Side] {
  const [a, b] = [session.team_a_wins, session.team_b_wins];
  return [
    { name: session.team_a, score: a, won: a > b },
    { name: session.team_b, score: b, won: b > a },
  ];
}

export function WinnerMark({ hero }: { hero?: boolean }) {
  const t = useTranslations("dealmeter");
  return (
    <span
      className={`shrink-0 inline-flex items-center font-black tracking-widest whitespace-nowrap text-win ${
        hero ? "gap-1.5 text-[13px]" : "gap-1 text-[11px]"
      }`}
    >
      <span className={hero ? undefined : "sr-only xl:not-sr-only"}>{t("winner")}</span>
      <Trophy className={hero ? "w-5 h-5" : "w-[15px] h-[15px]"} />
    </span>
  );
}

/** The panel that opens a match or series page: a line of facts, then the result. */
export function Hero({ meta, sides: [a, b] }: { meta: ReactNode; sides: [Side, Side] }) {
  const t = useTranslations("dealmeter");
  const draw = !a.won && !b.won;
  const name = (s: Side) => `text-lg lg:text-2xl font-bold truncate ${resultTone(s.won, draw)}`;
  const score = "text-right text-[32px] lg:text-5xl font-black tabular-nums leading-none";
  return (
    <section
      className={`${PANEL} flex flex-col gap-4.5 sm:gap-5.5 px-4 py-5 sm:px-7 sm:pt-6.5 sm:pb-7 mb-4 sm:mb-5`}
    >
      <h1 className="sr-only">
        {a.name} vs {b.name}
      </h1>
      <div className="flex flex-wrap lg:justify-center gap-x-4.5 gap-y-1.5 text-[13px] text-muted tabular-nums">
        {meta}
      </div>
      {/* Below lg, one team per row (name, then score): side by side, the winner's name loses ~80px to the mark. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2.5 lg:flex lg:gap-7">
        <div className="min-w-0 lg:flex-1 flex max-lg:flex-row-reverse items-center justify-end gap-3">
          {a.won && <WinnerMark hero />}
          <span className={name(a)}>{a.name}</span>
        </div>
        <div className="contents lg:flex lg:items-baseline lg:gap-4">
          <span className={`${score} ${scoreTone(a.won, draw, "text-team-1")}`}>{a.score}</span>
          <span className="hidden lg:inline text-muted text-xl font-bold">:</span>
          <span
            className={`max-lg:row-start-2 max-lg:col-start-2 ${score} ${scoreTone(b.won, draw, "text-team-2")}`}
          >
            {b.score}
          </span>
        </div>
        <div className="max-lg:row-start-2 max-lg:col-start-1 min-w-0 lg:flex-1 flex items-center gap-3">
          <span className={name(b)}>{b.name}</span>
          {b.won && <WinnerMark hero />}
        </div>
      </div>
      {draw && <span className="sr-only">{t("draw")}</span>}
    </section>
  );
}

function Scoreboard({ sides: [a, b] }: { sides: [Side, Side] }) {
  const t = useTranslations("dealmeter");
  const draw = !a.won && !b.won;
  const name = (s: Side) => `min-w-0 truncate text-[15px] font-semibold ${resultTone(s.won, draw)}`;
  const mark = <WinnerMark />;
  return (
    <span className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4">
      <span className="min-w-0 flex items-center justify-end gap-2">
        {a.won && mark}
        <span className={name(a)}>{a.name}</span>
      </span>
      <span className="flex items-baseline gap-2 text-[22px] font-black leading-none tabular-nums">
        <span className={scoreTone(a.won, draw, "text-team-1")}>{a.score}</span>
        <span className="text-[13px] text-muted">:</span>
        <span className={scoreTone(b.won, draw, "text-team-2")}>{b.score}</span>
      </span>
      <span className="min-w-0 flex items-center gap-2">
        <span className={name(b)}>{b.name}</span>
        {b.won && mark}
      </span>
      {draw && <span className="sr-only">{t("draw")}</span>}
    </span>
  );
}

const CELL = "text-[13px] text-muted tabular-nums whitespace-nowrap";

// One line from lg up. Below it the labels sit on top like a caption and the scoreboard takes its own line.
function Row({
  href,
  lead,
  sides,
  mid,
  durationMs,
  startIso,
  endIso,
  run,
}: {
  href: string;
  lead?: ReactNode;
  sides: [Side, Side];
  mid: ReactNode;
  durationMs: number | string;
  startIso: string;
  endIso: string;
  /** Series score after this game; its row also wears the winner's color on its edge. */
  run?: string;
}) {
  const locale = useLocale();
  const td = useTranslations("duration");
  const edge =
    run === undefined
      ? ""
      : `border-l-[3px] ${sides[0].won ? "border-team-1" : sides[1].won ? "border-team-2" : "border-transparent"}`;
  return (
    <li>
      <Link
        href={href}
        className={`flex flex-wrap lg:flex-nowrap items-center gap-x-3.5 gap-y-2.5 lg:gap-x-6 px-3.5 py-3.5 lg:px-4.5 hover:bg-white/[0.03] transition-colors ${edge}`}
      >
        <span className="shrink-0 lg:basis-20 max-lg:empty:hidden">{lead}</span>
        <span className="min-w-0 max-lg:order-1 max-lg:basis-full lg:flex-[1_1_380px]">
          <Scoreboard sides={sides} />
        </span>
        <span className={`min-w-0 lg:flex-[1_1_200px] ${CELL}`}>{mid}</span>
        <span className={`max-lg:hidden shrink-0 basis-19 text-right ${CELL}`}>
          {formatDuration(durationMs, td)}
        </span>
        <span className={`shrink-0 lg:basis-24 lg:text-right ${CELL}`}>
          {formatClock(startIso, locale)}
          <span className="max-lg:hidden"> – {formatClock(endIso, locale)}</span>
        </span>
        {run !== undefined && (
          <span className="shrink-0 max-lg:ml-auto lg:basis-11 text-right text-sm font-bold tabular-nums">
            {run}
          </span>
        )}
        <ChevronRight className="max-lg:hidden shrink-0 w-4 h-4 text-zinc-600" />
      </Link>
    </li>
  );
}

export function MatchRow({
  match,
  origin,
  leftTeam,
  lead,
  run,
}: {
  match: MatchSummary;
  origin: Origin;
  leftTeam?: string;
  lead?: ReactNode;
  run?: string;
}) {
  const q = new URLSearchParams(origin.session ? { ...origin.session } : {});
  return (
    <Row
      href={`/dealmeter/match/${encodeURIComponent(match.id)}${withOrigin(q, origin)}`}
      lead={lead}
      sides={sidesOf(match, leftTeam)}
      mid={<span className="block truncate">{match.world_name}</span>}
      durationMs={match.duration_ms}
      startIso={match.started_at}
      endIso={match.ended_at}
      run={run}
    />
  );
}

export function SessionRow({ session, origin }: { session: MatchSession; origin: Origin }) {
  const t = useTranslations("dealmeter");
  const games = session.games.toReversed(); // the API sends them newest first
  return (
    <Row
      href={sessionHref(sessionKey(session), origin)}
      lead={
        <span className="inline-block border border-zinc-700 rounded-full px-2 py-0.5 text-xs font-bold text-zinc-300 whitespace-nowrap">
          {t("seriesCount", { count: session.match_count })}
        </span>
      }
      sides={sessionSides(session)}
      mid={
        <span className="flex flex-wrap gap-1.5">
          {/* A long series shows how it opened: 3 games fit a phone's line, 5 the wide row's. */}
          {games.slice(0, 5).map((game, i) => {
            const [a, b] = sidesOf(game, session.team_a);
            return (
              <span
                key={game.id}
                className={`border border-zinc-800 rounded-md px-1.5 py-0.5 text-xs font-bold ${i < 3 ? "" : "max-lg:hidden"}`}
              >
                <span className={a.won ? "text-team-1" : undefined}>{a.score}</span>
                {" : "}
                <span className={b.won ? "text-team-2" : undefined}>{b.score}</span>
              </span>
            );
          })}
          {games.length > 3 && <span className="lg:hidden self-center">+{games.length - 3}</span>}
          {games.length > 5 && (
            <span className="max-lg:hidden self-center">+{games.length - 5}</span>
          )}
        </span>
      }
      durationMs={session.games.reduce((sum, g) => sum + (Number(g.duration_ms) || 0), 0)}
      startIso={session.started_at}
      endIso={session.ended_at}
    />
  );
}

/** A titled panel of rows; `ordered` when the rows' order is the point (a series' games). */
export function RowList({
  title,
  hint,
  ordered,
  children,
}: {
  title: ReactNode;
  hint?: string;
  ordered?: boolean;
  children: ReactNode;
}) {
  const List = ordered ? "ol" : "ul";
  return (
    <section className={`${PANEL} overflow-hidden`}>
      <div className="flex items-center justify-between gap-3 px-3.5 lg:px-4.5 py-3 bg-white/[0.02] border-b border-zinc-800">
        <h2 className="text-[13px] font-bold text-zinc-300">{title}</h2>
        {hint && <span className="max-sm:hidden text-xs text-muted">{hint}</span>}
      </div>
      <List className="divide-y divide-zinc-800">{children}</List>
    </section>
  );
}

// The two-line phone row, which is what most visitors load into.
export function RowListSkeleton({ rows }: { rows: number }) {
  return (
    <div className={`${PANEL} overflow-hidden divide-y divide-zinc-800 motion-safe:animate-pulse`}>
      <div className="px-3.5 lg:px-4.5 py-3">
        <div className="h-4 w-20 bg-zinc-800 rounded" />
      </div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex flex-col lg:flex-row lg:items-center gap-3 p-3.5 lg:px-4.5">
          <div className="h-4 w-28 bg-zinc-800 rounded lg:order-1" />
          <div className="h-5.5 w-48 max-w-full bg-zinc-800 rounded mx-auto" />
        </div>
      ))}
    </div>
  );
}

export function sessionKey(session: MatchSession): SessionKey {
  return {
    team1: session.team_a,
    team2: session.team_b,
    from: session.started_at,
    to: session.ended_at,
  };
}
