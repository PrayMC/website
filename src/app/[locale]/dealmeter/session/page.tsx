import { cache } from "react";
import type { Metadata } from "next";
import { TriangleAlert, SearchX } from "lucide-react";
import { getTranslations } from "next-intl/server";
import {
  getSessions,
  parsePage,
  parseSearch,
  parseSessionKey,
  formatDuration,
  formatTimeRange,
  type MatchSession,
  type SearchParams,
} from "@/lib/api";
import {
  Page,
  RowList,
  StatusMessage,
  BackLink,
  Hero,
  MatchRow,
  listHref,
  sessionKey,
  sessionSides,
  sidesOf,
} from "../ui";

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<SearchParams> };

// Keyed by (teams, time window) rather than a stable ID, so never indexed.
const noindex = (title: string): Metadata => ({ title, robots: { index: false } });

// Primitive args so `cache` dedupes the generateMetadata and page calls.
const loadSession = cache(
  async (
    team1: string,
    team2: string,
    from: string,
    to: string,
    search: string,
  ): Promise<MatchSession | null> => {
    const { sessions } = await getSessions(1, 1, search, { team1, team2, from, to });
    return sessions[0] ?? null;
  },
);

function load(q: SearchParams) {
  const key = parseSessionKey(q);
  return key && loadSession(key.team1, key.team2, key.from, key.to, parseSearch(q));
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = await searchParams; // outside the try: Next signals dynamic rendering by throwing
  const t = await getTranslations("dealmeter");
  try {
    const s = await load(q);
    if (!s) return noindex(t("seriesTitle"));
    const title = `Pray - ${s.team_a} vs ${s.team_b} (${s.team_a_wins}:${s.team_b_wins})`;
    return noindex(title); // og:title, og:locale and og:image come from metadata.title and the layout
  } catch {
    return noindex(t("seriesTitle"));
  }
}

export default async function SessionPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const t = await getTranslations("dealmeter");
  const td = await getTranslations("duration");
  const q = await searchParams;
  const search = parseSearch(q);
  const page = parsePage(q);
  const backHref = listHref(search, page);

  let session;
  try {
    session = await load(q);
  } catch (e) {
    console.error("session fetch failed", e);
    return (
      <StatusMessage
        icon={TriangleAlert}
        message={t("loadError")}
        backLabel={t("backToList")}
        backHref={backHref}
      />
    );
  }
  if (!session) {
    return (
      <StatusMessage
        icon={SearchX}
        message={t("seriesNotFound")}
        backLabel={t("backToList")}
        backHref={backHref}
      />
    );
  }

  const totalMs = session.games.reduce((sum, g) => sum + (Number(g.duration_ms) || 0), 0);
  const games = session.games.toReversed(); // the API sends them newest first
  const origin = { search, page, session: sessionKey(session) };
  const wins = [0, 0];
  const runs = games.map((g) => {
    sidesOf(g, session.team_a).forEach((side, i) => (wins[i] += Number(side.won)));
    return wins.join(" : ");
  });

  return (
    <Page>
      <div className="mb-6 sm:mb-8">
        <BackLink href={backHref} label={t("backToList")} />
      </div>

      <Hero
        meta={
          <>
            <span>{t("seriesCount", { count: session.match_count })}</span>
            <span>{formatTimeRange(session.started_at, session.ended_at, locale)}</span>
            <span className="max-sm:hidden">{formatDuration(totalMs, td)}</span>
            <span className="max-sm:hidden">
              {t("totalKills")} {session.team_a_kills} : {session.team_b_kills}
            </span>
          </>
        }
        sides={sessionSides(session)}
      />

      <RowList title={t("games")} hint={t("runningHint")} ordered>
        {games.map((match, i) => (
          <MatchRow
            key={match.id}
            match={match}
            origin={origin}
            leftTeam={session.team_a}
            lead={
              <span className="text-[13px] font-bold text-zinc-300">
                {t("gameNo", { n: i + 1 })}
              </span>
            }
            run={runs[i]}
          />
        ))}
      </RowList>
    </Page>
  );
}
