import type { Period } from "./period";
import { isSpreadMonthlyFact, type ShapeFact } from "./shape";

const DAY_MS = 86_400_000;
const dayMs = (d: string) => Date.parse(`${d}T00:00:00Z`);

/**
 * The facts a period counts, for every panel that totals them (cards,
 * breakdown, rankings, Trends).
 *
 * Calendar periods keep the plain day filter. A custom range can cut through a
 * month, so a calendar-month bill (`isSpreadMonthlyFact`: seats and
 * subscriptions dated the 1st) counts in proportion to the days of its month
 * the range covers — cost × days in range ÷ days in month — which is exactly
 * how the trend chart spreads it, so the cards add up to the chart. A whole
 * month counts the posted bill exactly, and ranges laid end to end add up.
 * Every other fact, Vercel's plan and tax charges included, counts whole when
 * its day is in range.
 */
export function factsInPeriod(facts: ShapeFact[], period: Pick<Period, "granularity" | "from" | "toExclusive">): ShapeFact[] {
  const { from, toExclusive } = period;
  if (period.granularity !== "custom") return facts.filter((r) => r.day >= from && r.day < toExclusive);

  const out: ShapeFact[] = [];
  for (const r of facts) {
    if (!isSpreadMonthlyFact(r)) {
      if (r.day >= from && r.day < toExclusive) out.push(r);
      continue;
    }
    const monthStart = dayMs(r.day);
    const [y, m] = r.day.split("-").map(Number);
    const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const monthEnd = monthStart + daysInMonth * DAY_MS;
    const overlapDays = Math.round((Math.min(monthEnd, dayMs(toExclusive)) - Math.max(monthStart, dayMs(from))) / DAY_MS);
    if (overlapDays >= daysInMonth) out.push(r); // the whole month: the bill as posted, no float rounding
    else if (overlapDays > 0) out.push({ ...r, costUsd: (r.costUsd * overlapDays) / daysInMonth });
  }
  return out;
}
