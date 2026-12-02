import { describe, expect, it } from "vitest";
import { buildExploreData, type RawScope } from "./build";
import { parsePeriod, allTimePeriod, customPeriod } from "./period";
import type { ShapeFact } from "./shape";

const NOW = new Date("2026-06-17T12:00:00Z");
const facts: ShapeFact[] = [
  { day: "2026-05-01", source: "cursor", costType: "seat", costUsd: 40, employeeId: "a", department: "Eng", fullName: "A", entityKey: "a@x", model: "" },
  { day: "2026-06-01", source: "cursor", costType: "seat", costUsd: 40, employeeId: "a", department: "Eng", fullName: "A", entityKey: "a@x", model: "" },
  { day: "2026-06-09", source: "anthropic", costType: "metered", costUsd: 100, employeeId: "a", department: "Eng", fullName: "A", entityKey: "k1", model: "opus" },
];

const companyScope: RawScope = {
  kind: "company", title: "Company", earliest: "2026-05", facts,
  headcounts: { Eng: 2 },
  employees: [{ id: "a", fullName: "A", department: "Eng" }, { id: "z", fullName: "Z", department: "Sales" }],
  toolColors: {}, horizons: {}, lastUpdated: { cursor: "2026-10-26", anthropic: null },
};

describe("buildExploreData", () => {
  it("scopes the scorecard/treemap/ranked to the selected period (June)", () => {
    const data = buildExploreData(companyScope, parsePeriod("2026-06", NOW));
    expect(data.scorecard).toMatchObject({ total: 140, seat: 40, metered: 100 });
    expect(data.totalToDate).toBe(180); // all facts, period-independent
    expect(data.ranked.kind).toBe("team");
    expect(data.ranked.rows[0]).toMatchObject({ id: "Eng", total: 140 });
  });

  it("re-slices instantly to a different period (May) from the SAME scope", () => {
    const data = buildExploreData(companyScope, parsePeriod("2026-05", NOW));
    expect(data.scorecard.total).toBe(40); // only the May seat fact
    expect(data.period.label).toBe("May 2026");
  });

  it("all-time view sums every fact and equals total-to-date", () => {
    const data = buildExploreData(companyScope, allTimePeriod("2026-05", NOW));
    expect(data.scorecard.total).toBe(180); // all three facts (May + June)
    expect(data.scorecard.total).toBe(data.totalToDate);
    expect(data.period.label).toBe("All time");
    expect(data.trend.vendor.length).toBeGreaterThan(0); // monthly buckets across the span
  });

  it("carries period-over-period trends, null on All time", () => {
    // May is complete relative to NOW (17 Jun): Eng went 40 → 140 May → June.
    const june = buildExploreData(companyScope, parsePeriod("2026-06", NOW), NOW);
    expect(june.trends).not.toBeNull();
    expect(june.trends!.priorLabel).toBe("May 2026");
    expect(buildExploreData(companyScope, allTimePeriod("2026-05", NOW), NOW).trends).toBeNull();
  });

  it("includes the company All-staff roster ($0 staff kept)", () => {
    const data = buildExploreData(companyScope, parsePeriod("2026-06", NOW));
    expect(data.allStaff).toBeDefined();
    expect(data.allStaff!.find((r) => r.id === "z")).toMatchObject({ total: 0, sub: "Sales" });
  });

  it("custom range: totals cards equal the trend's sum, no projection", () => {
    const NOV = new Date("2026-11-30T12:00:00Z");
    const mk = (day: string, source: ShapeFact["source"], costType: ShapeFact["costType"], costUsd: number): ShapeFact =>
      ({ day, source, costType, costUsd, employeeId: "a", department: "Eng", fullName: "A", entityKey: "a@x", model: "" });
    const scope: RawScope = { ...companyScope, earliest: "2026-09", facts: [
      mk("2026-10-01", "cursor", "seat", 31), mk("2026-11-01", "cursor", "seat", 30),
      mk("2026-10-20", "vercel", "subscription", 50), mk("2026-10-20", "anthropic", "metered", 100),
    ] };
    const data = buildExploreData(scope, customPeriod("2026-10-15", "2026-11-14", NOV), NOV);
    expect(data.scorecard.total).toBeCloseTo(181, 6);
    expect(data.scorecard.seat).toBeCloseTo(31, 6);
    expect(data.scorecard.subscription).toBeCloseTo(50, 6);
    const trendSum = data.trend.cost_type.reduce(
      (s, p) => s + Object.entries(p).reduce((a, [k, v]) => (k === "label" ? a : a + (v as number)), 0), 0);
    expect(trendSum).toBeCloseTo(data.scorecard.total, 6);
    expect(data.projection.periodEnd).toBeNull();
  });
  it("a whole-month custom range matches the Month view", () => {
    const month = buildExploreData(companyScope, parsePeriod("2026-05", NOW), NOW);
    const custom = buildExploreData(companyScope, customPeriod("2026-05-01", "2026-05-31", NOW), NOW);
    expect(custom.scorecard).toEqual(month.scorecard);
    expect(custom.ranked).toEqual(month.ranked);
    expect(custom.treemap).toEqual(month.treemap);
  });
});
