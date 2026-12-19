import { cache } from "react";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/dealmeter";
const TTL_SECONDS = 30;
const SEOUL = "Asia/Seoul";
// Same rule as the backend's route guard; the plugin generates 9-char alphanumeric IDs.
const MATCH_ID_RE = /^[A-Za-z0-9]{1,12}$/;
// Keeps the backend's OFFSET arithmetic away from bigint overflow.
export const MAX_PAGE = 100_000;

/** `?a=1&a=2` arrives as an array, so every param is read through `first()`. */
export type SearchParams = Record<string, string | string[] | undefined>;

function first(v: SearchParams[string]): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

export const MAX_QUERY_LENGTH = 64;

const text = (v: SearchParams[string]) => first(v).trim().slice(0, MAX_QUERY_LENGTH);

export function parseSearch(q: SearchParams) {
  return text(q.search);
}

export function parsePage(q: SearchParams) {
  return Math.min(MAX_PAGE, Math.max(1, parseInt(first(q.page), 10) || 1));
}

/** Re-serialized so the backend's ::timestamptz cast only ever sees ISO 8601. */
export function parseSessionKey(q: SearchParams): SessionKey | null {
  const [team1, team2] = [text(q.team1), text(q.team2)];
  const [fromMs, toMs] = [Date.parse(first(q.from)), Date.parse(first(q.to))];
  if (!team1 || !team2 || Number.isNaN(fromMs) || Number.isNaN(toMs) || fromMs > toMs) return null;
  return { team1, team2, from: new Date(fromMs).toISOString(), to: new Date(toMs).toISOString() };
}

export interface MatchSummary {
  id: string;
  team1_name: string;
  team2_name: string;
  team1_kills: number;
  team2_kills: number;
  winner_team: string | null;
  world_name: string | null;
  duration_ms: number | string;
  started_at: string;
  ended_at: string;
}

export interface MatchSession {
  team_a: string;
  team_b: string;
  match_count: number;
  team_a_wins: number;
  team_b_wins: number;
  team_a_kills: number;
  team_b_kills: number;
  started_at: string;
  ended_at: string;
  games: MatchSummary[];
}

interface SessionListResponse {
  sessions: MatchSession[];
  pagination: { totalPages: number };
}

export interface MatchPlayer {
  id: number;
  player_uuid: string;
  player_name: string;
  class_name: string;
  kills: number;
  deaths: number;
  damage: number;
  melee_hits: number;
  bow_shots: number;
  archer_tags: number;
  splash_heal: number;
  damage_taken: number | null;
  self_heal: number | null;
  ally_heal: number | null;
  enemy_heal: number | null;
}

interface MatchEvent {
  id: number;
  event_time: string;
  actor_uuid: string | null;
  actor_name: string | null;
  target_uuid: string | null;
  target_name: string | null;
  weapon: string | null;
}

export interface MatchDetail extends MatchSummary {
  team1_players: MatchPlayer[];
  team2_players: MatchPlayer[];
  events: MatchEvent[];
}

export interface SessionKey {
  team1: string;
  team2: string;
  from: string;
  to: string;
}

// `revalidate` is a no-op under OpenNext's default cache on Workers, so use the Workers Cache API.
async function cachedFetch(url: string): Promise<Response> {
  const init = { headers: { "User-Agent": "kitmap-website" } }; // the API's WAF rejects UA-less requests
  const cache = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;
  if (!cache) return fetch(url, { ...init, next: { revalidate: TTL_SECONDS } });

  const key = new Request(url);
  const hit = await cache.match(key);
  if (hit) return hit;

  const res = await fetch(url, init);
  if (res.ok) {
    const copy = new Response(res.clone().body, res);
    copy.headers.set("Cache-Control", `public, max-age=${TTL_SECONDS}`);
    await cache.put(key, copy).catch((e) => console.error("cache.put failed", e));
  }
  return res;
}

export async function getSessions(
  page: number,
  limit: number,
  search: string,
  key?: SessionKey,
): Promise<SessionListResponse> {
  const q = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (search) q.set("search", search);
  if (key) for (const [k, v] of Object.entries(key)) q.set(k, v);
  const res = await cachedFetch(`${API_BASE}/matches/sessions?${q}`);
  if (!res.ok) throw new Error(`Failed to fetch sessions (${res.status})`);
  const data: Partial<SessionListResponse> = await res.json();
  if (!Array.isArray(data.sessions) || typeof data.pagination?.totalPages !== "number") {
    throw new Error("Unexpected sessions response shape");
  }
  return data as SessionListResponse;
}

/** `cache` lets generateMetadata and the page share one fetch per request. */
export const getMatch = cache(async (id: string): Promise<MatchDetail | null> => {
  if (!MATCH_ID_RE.test(id)) return null;
  const res = await cachedFetch(`${API_BASE}/matches/${encodeURIComponent(id)}`);
  if (res.status === 404 || res.status === 400) return null;
  if (!res.ok) throw new Error(`Failed to fetch match (${res.status})`);
  const data: Partial<MatchDetail> = await res.json();
  if (![data.team1_players, data.team2_players, data.events].every(Array.isArray)) {
    throw new Error("Unexpected match response shape");
  }
  return data as MatchDetail;
});

export function getWinners(match: MatchSummary) {
  const winner = match.winner_team?.toLowerCase();
  const team1Won = winner === match.team1_name.toLowerCase();
  const team2Won = !team1Won && winner === match.team2_name.toLowerCase();
  return { team1Won, team2Won, draw: !team1Won && !team2Won };
}

export const seriesMs = (session: MatchSession) =>
  session.games.reduce((sum, g) => sum + (Number(g.duration_ms) || 0), 0);

export function formatDuration(ms: number | string, t: (key: "hour" | "min" | "sec") => string) {
  const n = Number(ms);
  const total = Number.isFinite(n) && n > 0 ? Math.floor(n / 1000) : 0;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return `${h ? h + t("hour") : ""}${m}${t("min")}${total % 60}${t("sec")}`;
}

// Korean pages borrow ja's date format: "11/22 20:20", not "11. 22. 오후 08:20".
const dateLocale = (locale: string) => (locale === "ko" ? "ja" : locale);

export function formatDate(iso: string, locale: string) {
  return new Date(iso).toLocaleString(dateLocale(locale), {
    timeZone: SEOUL,
    timeZoneName: "short",
  });
}

function formatShortDate(iso: string, locale: string) {
  return new Date(iso).toLocaleString(locale, {
    timeZone: SEOUL,
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "12월 19일": the heading a day's matches are listed under. The year shows once it isn't this one. */
export function formatDay(iso: string, locale: string) {
  const d = new Date(iso);
  const year = (d: Date) => d.toLocaleDateString("en", { timeZone: SEOUL, year: "numeric" });
  return d.toLocaleDateString(locale, {
    timeZone: SEOUL,
    year: year(d) === year(new Date()) ? undefined : "numeric",
    month: "long",
    day: "numeric",
  });
}

export function formatClock(iso: string, locale: string) {
  return new Date(iso).toLocaleTimeString(dateLocale(locale), {
    timeZone: SEOUL,
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "01:12": how far into a match something happened. */
export function formatElapsed(ms: number) {
  const sec = Math.max(0, Math.floor(ms / 1000)) || 0;
  return `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
}

export function formatTimeRange(startIso: string, endIso: string, pageLocale: string) {
  const locale = dateLocale(pageLocale);
  const start = new Date(startIso);
  const end = new Date(endIso);
  const day = (d: Date) => d.toLocaleDateString(locale, { timeZone: SEOUL });
  const endLabel =
    day(start) === day(end) ? formatClock(endIso, pageLocale) : formatShortDate(endIso, locale);
  return `${formatShortDate(startIso, locale)} – ${endLabel}`;
}

export function getHeadUrl(playerUuid: string) {
  return `https://api.mcheads.org/head/${encodeURIComponent(playerUuid.replace(/-/g, ""))}/64`;
}
