/**
 * The range picker works in local `Date`s; the dashboard works in UTC
 * "YYYY-MM-DD" strings. This file is the only place the two meet.
 *
 * A picker date is local midnight of the day clicked, so it is read back by its
 * local parts. `toISOString()` would convert it to UTC first and name the
 * previous day for anyone west of UTC (or the next, east of it, late at night).
 */
import { customPeriod, shiftDays, type Period } from "./period";

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Local midnight of a "YYYY-MM-DD" day, for the picker. */
export function isoToLocalDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** The calendar day a picker `Date` names, as "YYYY-MM-DD". */
export function localDateToIso(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** The range the picker opens with: the period on screen, ending no later than today. */
export function initialSelection(period: Period, today: string): { from: string; to: string } {
  const last = shiftDays(period.toExclusive, -1);
  return { from: period.from, to: last < today ? last : today };
}

/**
 * The period Apply leads to. An untouched selection leaves the period as it
 * was: the picker opens a "to date" cycle (15 Nov – 14 Dec) cut at today
 * (15–30 Nov), and applying that cut would silently shrink the cycle.
 */
export function periodFromPick(
  period: Period,
  initial: { from: string; to: string },
  picked: { from: string; to: string },
  now: Date,
): Period {
  if (picked.from === initial.from && picked.to === initial.to) return period;
  return customPeriod(picked.from, picked.to, now);
}

/**
 * The first month the picker shows ("YYYY-MM-01"): the range's last month,
 * stepped back so it lands in the final pane — but never before the range's
 * first month (a range inside one month opens on that month).
 */
export function pickerDefaultMonth(sel: { from: string; to: string }, months: 1 | 2): string {
  const [y, m] = sel.to.split("-").map(Number);
  const index = y * 12 + (m - 1) - (months - 1); // months since year 0
  const back = `${Math.floor(index / 12)}-${pad2((index % 12) + 1)}-01`;
  const first = `${sel.from.slice(0, 7)}-01`;
  return back > first ? back : first;
}
