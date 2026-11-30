import type { Vendor, CostType } from "@/lib/types";
import { VENDOR_COLORS, COST_TYPE_COLORS } from "@/lib/colors";
import { VENDOR_LABEL, COST_TYPE_LABEL, COST_TYPE_ORDER } from "@/lib/types";
import type { Dim, TrendPoint, TreemapNode, RankRow, RankSegment, Scorecard } from "./types";
import { enumerateBuckets, customBucketGrain, type Period, type Bucket } from "./period";
import { UNASSIGNED_PREFIX } from "@/lib/ingest/seat-months";
import { formatPeople } from "@/lib/utils";
import { modelLabel } from "@/lib/model-labels";
import { isPseudoEntity } from "@/lib/pseudo-entities";

export interface ShapeFact {
  day: string;
  source: Vendor;
  costType: CostType;
  costUsd: number;
  employeeId: string | null;
  department: string | null;
  fullName: string | null;
  entityKey: string;
  model: string;
}

export const UNATTRIBUTED = "Unattributed";
/** Pseudo-team for backfilled seat months with no member data — by nature not team-attributable. */
export const SHARED_SEATS = "Shared seats";
/** Vendor-dim key prefix for `source === "other"` facts: `other:${model}` (per-tool, not per-vendor). */
export const OTHER_KEY_PREFIX = "other:";

/** User-assigned colors for "other" (recurring, non-integrated) tools, keyed by tool/model name. */
export type ToolColors = Record<string, string>;

const dimKey = (r: ShapeFact, dim: Dim): string =>
  dim === "vendor" ? (r.source === "other" ? `${OTHER_KEY_PREFIX}${r.model}` : r.source) : r.costType;

/**
 * Facts that represent a MONTHLY cost posted as a single fact: seats and subscriptions, stamped
 * to the 1st (Vercel's plan and tax lines to its billing day). Shared taxonomy — the projection
 * treats these as a monthly level; trend charts spread the 1st-dated ones (`isSpreadMonthlyFact`)
 * across the month instead of spiking the 1st.
 */
export function isMonthlyLevelFact(f: ShapeFact): boolean {
  return f.costType === "seat" || f.costType === "subscription";
}

/**
 * A monthly-level fact that is a calendar-month bill, to be spread across its
 * month: dated the 1st. The exception it excludes is Vercel's plan and tax
 * lines (FOCUS Purchase / Tax → subscription), dated by ChargePeriodStart —
 * Vercel's own billing day, any day of the month — which count whole, on that
 * day, like daily spend.
 */
export function isSpreadMonthlyFact(f: ShapeFact): boolean {
  return isMonthlyLevelFact(f) && f.day.endsWith("-01");
}

/**
 * Sources whose day-level figures are an even spread of a longer paste (Claude Team:
 * ingest/claude-spread.ts) — fair over a week, invented for a single day.
 */
export const SPREAD_SOURCES: ReadonlySet<string> = new Set(["claude_team"]);

/** Human label for a dim value. Vendor-dim "other:<tool>" keys resolve to the tool name verbatim. */
export function dimLabel(dim: Dim, key: string): string {
  if (dim === "vendor" && key.startsWith(OTHER_KEY_PREFIX)) return key.slice(OTHER_KEY_PREFIX.length);
  return dim === "vendor" ? VENDOR_LABEL[key as Vendor] ?? key : COST_TYPE_LABEL[key as CostType] ?? key;
}

/** Color for a dim value — exported for the ranked-list segmented bars. Vendor-dim "other:<tool>"
 * keys resolve through the caller-supplied toolColors map, falling back to the generic "other" grey. */
export function dimColorFor(dim: Dim, key: string, toolColors?: ToolColors): string {
  if (dim === "vendor" && key.startsWith(OTHER_KEY_PREFIX)) {
    return toolColors?.[key.slice(OTHER_KEY_PREFIX.length)] ?? VENDOR_COLORS.other;
  }
  return dim === "vendor" ? VENDOR_COLORS[key as Vendor] ?? "#6ea8fe" : COST_TYPE_COLORS[key as CostType] ?? "#6ea8fe";
}
const teamSlug = (dept: string) => encodeURIComponent(dept);
const sum = (rows: ShapeFact[]) => rows.reduce((s, r) => s + r.costUsd, 0);

function totalsBy(rows: ShapeFact[], key: (r: ShapeFact) => string): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + r.costUsd);
  return m;
}

/** Sort comparator for a dim: vendors by value desc, cost types canonical (seat first). */
const dimCompare = (dim: Dim) => (a: { key: string; value: number }, b: { key: string; value: number }) =>
  dim === "cost_type"
    ? COST_TYPE_ORDER.indexOf(a.key as CostType) - COST_TYPE_ORDER.indexOf(b.key as CostType)
    : b.value - a.value;

/** Per-row spend split for both dims (for the color bars): vendors sorted desc, cost types canonical. */
function segmentsByDim(rows: ShapeFact[], toolColors?: ToolColors): Record<Dim, RankSegment[]> {
  const build = (dim: Dim): RankSegment[] =>
    [...totalsBy(rows, (r) => dimKey(r, dim)).entries()]
      .filter(([, v]) => v > 0)
      .map(([key, value]) => ({ key, value: Math.round(value * 100) / 100, color: dimColorFor(dim, key, toolColors) }))
      .sort(dimCompare(dim));
  return { vendor: build("vendor"), cost_type: build("cost_type") };
}

/**
 * Per vendor-dim series key: the fraction of its spend that is monthly-level
 * (seats, subscriptions, monthly snapshots — the amortized flat bands).
 * Feeds seriesOrder so predictable fixed costs sink to the base of the stack
 * and variable spend wiggles on top of them.
 */
export function vendorFixedShare(rows: ShapeFact[]): Map<string, number> {
  const total = new Map<string, number>();
  const fixed = new Map<string, number>();
  for (const r of rows) {
    const k = dimKey(r, "vendor");
    total.set(k, (total.get(k) ?? 0) + r.costUsd);
    if (isMonthlyLevelFact(r)) fixed.set(k, (fixed.get(k) ?? 0) + r.costUsd);
  }
  return new Map([...total.entries()].map(([k, t]) => [k, t > 0 ? (fixed.get(k) ?? 0) / t : 0]));
}

/**
 * Stack order for the trend chart's series, from ALL data points (every dim
 * value that appears in any bucket). Cost types stack canonically (seat at
 * the base). Vendors stack by fixed share desc when a share map is given —
 * flat subscription/seat bands at the base, variable spend on top — then by
 * total desc (the whole order without a map). First series renders at the
 * bottom.
 */
export function seriesOrder(data: TrendPoint[], dim: Dim, fixedShare?: Map<string, number>): string[] {
  const totals = new Map<string, number>();
  for (const p of data) {
    for (const [k, v] of Object.entries(p)) {
      if (k === "label" || typeof v !== "number") continue;
      totals.set(k, (totals.get(k) ?? 0) + v);
    }
  }
  return [...totals.entries()]
    .map(([key, value]) => ({ key, value }))
    .sort((a, b) => {
      if (dim === "cost_type") return dimCompare(dim)(a, b);
      const byShare = (fixedShare?.get(b.key) ?? 0) - (fixedShare?.get(a.key) ?? 0);
      return byShare !== 0 ? byShare : b.value - a.value;
    })
    .map(({ key }) => key);
}

/** Group period-scoped facts by an entity key (dept or employee id). */
function groupBy(rows: ShapeFact[], key: (r: ShapeFact) => string | null): Map<string, ShapeFact[]> {
  const m = new Map<string, ShapeFact[]>();
  for (const r of rows) {
    const k = key(r);
    if (k == null) continue;
    (m.get(k) ?? m.set(k, []).get(k)!).push(r);
  }
  return m;
}

/**
 * Period-scoped trend, adaptively bucketed (day→the trailing fortnight,
 * week→day, month→day, quarter→week, year→month, custom→day / 7 days / month
 * by length). On charts with bars shorter than a month, calendar-month bills
 * (seats and subscriptions dated the 1st — `isSpreadMonthlyFact`) are amortized
 * evenly across their month's days: without this a quarter's first week towers
 * with the whole quarter's fixed spend while later weeks look free. Vercel's
 * plan and tax charges, dated on Vercel's billing day, stay on that day. Totals
 * are preserved; month-bucketed views are unaffected.
 */
export function trendForPeriod(rows: ShapeFact[], period: Period, dim: Dim): TrendPoint[] {
  const DAY_MS = 86_400_000;
  const buckets = enumerateBuckets(period);
  const points = new Map<string, TrendPoint>(buckets.map((b) => [b.key, { label: b.label }]));
  const amortize = period.granularity !== "year" && period.granularity !== "all";
  // Read the window the buckets actually cover, not the period: the Day view's
  // buckets reach back before `period.from`, and for every other granularity
  // the two are identical.
  const windowFrom = buckets[0].from;
  const windowTo = buckets[buckets.length - 1].toExclusive;
  // Guarding here rather than per row is what lets a monthly-level fact be
  // spread across its whole month and land only on the days the window keeps:
  // a seat stamped 1 June belongs in a 15–21 June week even though the 1st
  // doesn't. It also keeps out-of-range days away from bucketKey's index math.
  const add = (day: string, k: string, usd: number) => {
    if (day < windowFrom || day >= windowTo) return;
    const pt = points.get(bucketKey(day, period, buckets));
    if (!pt) return;
    pt[k] = ((pt[k] as number) ?? 0) + usd;
  };
  for (const r of rows) {
    const k = dimKey(r, dim);
    if (amortize && isSpreadMonthlyFact(r)) {
      const month = r.day.slice(0, 7);
      const start = Date.parse(`${month}-01T00:00:00Z`);
      const [y, m] = month.split("-").map(Number);
      const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
      // Skip months the window can't touch — otherwise every scope row spreads.
      if (`${month}-01` >= windowTo || new Date(start + days * DAY_MS).toISOString().slice(0, 10) <= windowFrom) continue;
      for (let i = 0; i < days; i++) add(new Date(start + i * DAY_MS).toISOString().slice(0, 10), k, r.costUsd / days);
    } else {
      add(r.day, k, r.costUsd);
    }
  }
  return buckets.map((b) => points.get(b.key)!);
}

function bucketKey(day: string, period: Period, buckets: Bucket[]): string {
  const grain = period.granularity === "custom" ? customBucketGrain(period) : null;
  // Day-grain buckets (day / week / month, short custom ranges) key straight off the date.
  if (period.granularity === "day" || period.granularity === "week" || period.granularity === "month" || grain === "day") return day;
  if (period.granularity === "year" || period.granularity === "all" || grain === "month") return day.slice(0, 7); // "YYYY-MM"
  // 7-day buckets (quarter, mid-length custom ranges) count from period.from.
  const DAY_MS = 86_400_000;
  const idx = Math.floor((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${period.from}T00:00:00Z`)) / (7 * DAY_MS));
  return buckets[Math.min(idx, buckets.length - 1)].key; // clamp into the clipped final week
}

/** Treemap nodes for a dim (or model), top-N by spend + an "Other" bucket. */
export function treemapByDim(rows: ShapeFact[], dim: Dim | "model", topN = 12, toolColors?: ToolColors): TreemapNode[] {
  const keyFn = dim === "model" ? (r: ShapeFact) => r.model || "(no model)" : (r: ShapeFact) => dimKey(r, dim);
  const totals = [...totalsBy(rows, keyFn).entries()].filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const head = totals.slice(0, topN);
  const rest = totals.slice(topN).reduce((s, [, v]) => s + v, 0);
  const nodes: TreemapNode[] = head.map(([key, value]) => ({
    key,
    label: dim === "model" ? modelLabel(key) : dimLabel(dim, key),
    value: Math.round(value * 100) / 100,
    color: dim === "model" ? "#6ea8fe" : dimColorFor(dim, key, toolColors),
  }));
  if (rest > 0) nodes.push({ key: "__other__", label: "Other", value: Math.round(rest * 100) / 100, color: "#3a4150" });
  return nodes;
}

export function scorecardFor(rows: ShapeFact[]): Scorecard {
  const split = { seat: 0, subscription: 0, overage: 0, metered: 0 } as Record<CostType, number>;
  for (const r of rows) split[r.costType] += r.costUsd;
  return { total: sum(rows), ...split };
}

/**
 * Department rankings (rows already filtered to the period). Two pseudo-rows
 * pin to the bottom regardless of size — they aren't teams, so they must not
 * distort the ranking:
 *   - "Shared seats": backfilled seat months with no member data (entity keys
 *     with the `unassigned seats` prefix) — by nature not team-attributable.
 *   - "Unattributed": unmatched entity keys + employees with no department.
 */
export function rankTeams(rows: ShapeFact[], headcounts: Map<string, number>, toolColors?: ToolColors): RankRow[] {
  const shared = rows.filter((r) => r.entityKey.startsWith(UNASSIGNED_PREFIX));
  const attributable = rows.filter((r) => !r.entityKey.startsWith(UNASSIGNED_PREFIX));

  const byDept = groupBy(attributable, (r) => r.department ?? UNATTRIBUTED);
  const unattributed = byDept.get(UNATTRIBUTED) ?? [];
  byDept.delete(UNATTRIBUTED);

  const teams: RankRow[] = [...byDept.entries()]
    .map(([dept, facts]) => {
      const total = sum(facts);
      const head = headcounts.get(dept) ?? 0;
      return {
        id: dept,
        label: dept,
        total: Math.round(total * 100) / 100,
        href: `/explore/${teamSlug(dept)}`,
        perHead: head === 0 ? null : Math.round((total / head) * 100) / 100,
        sub: head ? formatPeople(head) : undefined,
        segments: segmentsByDim(facts, toolColors),
      };
    })
    .sort((a, b) => b.total - a.total);

  if (shared.length > 0) {
    teams.push({
      id: SHARED_SEATS,
      label: SHARED_SEATS,
      total: Math.round(sum(shared) * 100) / 100,
      href: undefined,
      perHead: null,
      sub: "backfilled seat months — no member data",
      segments: segmentsByDim(shared, toolColors),
    });
  }
  if (unattributed.length > 0) {
    // Describe what is actually IN this row (which is period/vendor-filtered),
    // not global roster stats: matched people lacking a department, unassigned
    // tools/Vercel projects (team-level charges), unmatched entity keys, and
    // by-design person-less costs (OpenAI org, Anthropic unkeyed) — which Data
    // files under "Not person-attributable", NOT the unmatched queue.
    const people = new Set(unattributed.filter((r) => r.employeeId).map((r) => r.employeeId)).size;
    const projectish = unattributed.some((r) => !r.employeeId && isPersonLess(r));
    const keyless = unattributed.filter((r) => !r.employeeId && !isPersonLess(r));
    const unmatched = keyless.some((r) => !isPseudoEntity(r.entityKey));
    const notAPerson = keyless.some((r) => isPseudoEntity(r.entityKey));
    const parts = [
      people ? `${formatPeople(people)} without a department` : "",
      projectish ? "unassigned projects & team-level charges — see Data" : "",
      unmatched ? "unmatched keys — see Data" : "",
      notAPerson ? "costs not tied to a person — see Data" : "",
    ].filter(Boolean);
    teams.push({
      id: UNATTRIBUTED,
      label: UNATTRIBUTED,
      total: Math.round(sum(unattributed) * 100) / 100,
      href: undefined,
      perHead: null,
      sub: parts.join(" · "),
      segments: segmentsByDim(unattributed, toolColors),
    });
  }
  return teams;
}

/** People rankings within a team (rows already filtered to team + period). */
export function rankPeople(
  rows: ShapeFact[],
  teamDept: string,
  employees: { id: string; fullName: string | null }[],
  toolColors?: ToolColors,
): RankRow[] {
  // No idleness flag here: seat-plan usage isn't metered, so "no usage-based
  // spend" says nothing about whether the person actually uses the tool.
  const agg = new Map<string, number>();
  for (const r of rows) {
    if (!r.employeeId) continue;
    agg.set(r.employeeId, (agg.get(r.employeeId) ?? 0) + r.costUsd);
  }
  const byEmp = groupBy(rows, (r) => r.employeeId);
  const nameById = new Map(employees.map((e) => [e.id, e.fullName ?? "(unknown)"]));
  return [...agg.entries()]
    .map(([id, total]) => ({
      id,
      label: nameById.get(id) ?? "(unknown)",
      total: Math.round(total * 100) / 100,
      href: `/explore/${teamSlug(teamDept)}/${id}`,
      segments: segmentsByDim(byEmp.get(id) ?? [], toolColors),
    }))
    .sort((a, b) => b.total - a.total);
}

/**
 * Costs that are structurally person-less — billed to the org or a team,
 * never assignable to an employee: recurring tool costs ("other", and
 * vendor-tagged subscription facts like a platform fee), Vercel project
 * charges, and any department-attributed fact without an employee (e.g.
 * OpenRouter workspace-key usage mapped to a department).
 */
const isPersonLess = (r: ShapeFact): boolean =>
  r.source === "other" || r.source === "vercel" || r.costType === "subscription" || (!r.employeeId && !!r.department);

/**
 * Department-attributed, person-less costs have no employee to pin them to
 * (recurring tools, Vercel projects, and workspace-owned API keys are billed
 * to the team, not a person) — they render as their own "Tools &
 * infrastructure" list on team pages: "other" and vendor-tagged subscription
 * rows grouped by tool (model), Vercel rows by project (entityKey),
 * OpenRouter workspace usage by workspace (entityKey), never mixed in with
 * people.
 */
export function rankTools(rows: ShapeFact[], toolColors?: ToolColors): RankRow[] {
  const personLess = rows.filter((r) => isPersonLess(r) && !r.employeeId);
  const byKey = groupBy(personLess, (r) =>
    r.source === "vercel"
      ? `vercel:${r.entityKey}`
      : r.source === "openrouter" && r.costType === "metered"
        ? `openrouter:${r.entityKey}`
        : `other:${r.model}`,
  );
  return [...byKey.entries()]
    .map(([key, toolRows]) => ({
      id: `tool:${key}`,
      label: key.slice(key.indexOf(":") + 1),
      total: Math.round(sum(toolRows) * 100) / 100,
      href: undefined,
      sub: key.startsWith("vercel:")
        ? "Vercel project"
        : key.startsWith("openrouter:")
          ? "OpenRouter workspace key"
          : "recurring tool subscription",
      segments: segmentsByDim(toolRows, toolColors),
    }))
    .sort((a, b) => b.total - a.total);
}

/** Company-wide: every employee with their (period-scoped) spend, roster-driven. */
export function rankAllStaff(
  rows: ShapeFact[],
  employees: { id: string; fullName: string | null; department: string | null }[],
  toolColors?: ToolColors,
): RankRow[] {
  const byEmp = groupBy(rows, (r) => r.employeeId);
  return employees
    .map((e) => {
      const dept = e.department ?? UNATTRIBUTED;
      const facts = byEmp.get(e.id) ?? [];
      return {
        id: e.id,
        label: e.fullName ?? "(unknown)",
        total: Math.round(sum(facts) * 100) / 100,
        sub: dept,
        href: `/explore/${teamSlug(dept)}/${e.id}`,
        segments: segmentsByDim(facts, toolColors),
      };
    })
    .sort((a, b) => b.total - a.total);
}

/** A line item's model shown by its display name, without repeating the vendor it already names ("Cursor - Bugbot" → "Bugbot"). */
const lineDetail = (source: Vendor, detail: string): string => {
  const label = modelLabel(detail);
  const prefix = `${VENDOR_LABEL[source]} - `;
  return label.startsWith(prefix) ? label.slice(prefix.length) : label;
};

/** Individual leaf line items: vendor · cost-type · model/entity. */
export function lineItems(rows: ShapeFact[], toolColors?: ToolColors): RankRow[] {
  const agg = new Map<string, number>();
  const meta = new Map<string, { source: Vendor; costType: CostType; detail: string }>();
  for (const r of rows) {
    const detail = r.model || r.entityKey || "—";
    const k = `${r.source}|${r.costType}|${detail}`;
    agg.set(k, (agg.get(k) ?? 0) + r.costUsd);
    meta.set(k, { source: r.source, costType: r.costType, detail });
  }
  return [...agg.entries()]
    .map(([k, total]) => {
      const m = meta.get(k)!;
      const value = Math.round(total * 100) / 100;
      return {
        id: k,
        label: `${VENDOR_LABEL[m.source]} · ${COST_TYPE_LABEL[m.costType] ?? m.costType} · ${lineDetail(m.source, m.detail)}`,
        total: value,
        // One-segment bars so line items wear the same colors as the charts.
        segments: {
          vendor: [{ key: m.source, value, color: dimColorFor("vendor", m.source, toolColors) }],
          cost_type: [{ key: m.costType, value, color: dimColorFor("cost_type", m.costType) }],
        } as Record<Dim, RankSegment[]>,
      };
    })
    .sort((a, b) => b.total - a.total);
}
