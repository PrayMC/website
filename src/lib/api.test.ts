import { test, mock } from "node:test";
import assert from "node:assert/strict";
import {
  parsePage,
  parseSearch,
  parseSessionKey,
  formatDate,
  formatDay,
  formatClock,
  formatElapsed,
  formatTimeRange,
  MAX_PAGE,
} from "./api.ts";

test("parsePage clamps to 1..MAX_PAGE and takes the first repeated value", () => {
  assert.equal(parsePage({}), 1);
  assert.equal(parsePage({ page: "abc" }), 1);
  assert.equal(parsePage({ page: "-3" }), 1);
  assert.equal(parsePage({ page: ["4", "9"] }), 4);
  assert.equal(parsePage({ page: "999999999" }), MAX_PAGE);
});

test("parseSearch trims and caps length", () => {
  assert.equal(parseSearch({ search: "  kim  " }), "kim");
  assert.equal(parseSearch({ search: "x".repeat(100) }).length, 64);
});

test("parseSessionKey validates teams and time window, re-serializing to ISO", () => {
  const ok = { team1: " a ", team2: "b", from: "2026-09-15 13:00Z", to: "2026-09-15T14:00:00Z" };
  assert.deepEqual(parseSessionKey(ok), {
    team1: "a",
    team2: "b",
    from: "2026-09-15T13:00:00.000Z",
    to: "2026-09-15T14:00:00.000Z",
  });
  assert.equal(parseSessionKey({ ...ok, team2: " " }), null);
  assert.equal(parseSessionKey({ ...ok, from: "nope" }), null);
  assert.equal(parseSessionKey({ ...ok, from: ok.to, to: ok.from }), null);
});

test("Korean pages show dates with slashes and a 24-hour clock, like Japanese", () => {
  const start = "2026-11-22T11:20:00Z";
  const end = "2026-11-22T13:08:00Z";
  assert.equal(formatTimeRange(start, end, "ko"), "11/22 20:20 – 22:08");
  assert.equal(formatDate(end, "ko"), "2026/11/22 22:08:00 GMT+9");
});

test("formatDay drops the year only for this year in Seoul, whatever the server's zone", () => {
  // 00:30 on Jan 1 2027 in Seoul, which is still 2026 in UTC.
  mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-31T15:30:00Z") });
  const tz = process.env.TZ;
  process.env.TZ = "UTC"; // where the site runs; in Seoul the server's year can't differ
  try {
    assert.equal(formatDay("2026-12-31T15:10:00Z", "en"), "January 1");
    assert.equal(formatDay("2027-01-01T03:00:00Z", "en"), "January 1");
    assert.equal(formatDay("2026-12-31T14:00:00Z", "ko"), "2026년 12월 31일");
  } finally {
    if (tz === undefined) delete process.env.TZ;
    else process.env.TZ = tz;
    mock.timers.reset();
  }
});

test("formatClock is Seoul time: 24-hour in Korean, 12-hour in English", () => {
  assert.equal(formatClock("2026-11-22T11:20:00Z", "ko"), "20:20");
  assert.equal(formatClock("2026-11-22T11:20:00Z", "en"), "08:20 PM");
});

test("formatElapsed pads minutes and seconds and never goes negative", () => {
  const start = "2026-11-22T11:00:00Z";
  assert.equal(formatElapsed(start, "2026-11-22T11:01:12Z"), "01:12");
  assert.equal(formatElapsed(start, "2026-11-22T12:05:09Z"), "65:09");
  assert.equal(formatElapsed(start, "2026-11-22T10:59:00Z"), "00:00");
  assert.equal(formatElapsed(start, "nope"), "00:00");
});
