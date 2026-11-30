import { describe, expect, it } from "vitest";
import { factsInPeriod } from "./period-facts";
import { customPeriod, parsePeriod } from "./period";
import type { ShapeFact } from "./shape";

const NOV = new Date("2026-11-30T12:00:00Z");
const f = (day: string, source: ShapeFact["source"], costType: ShapeFact["costType"], costUsd: number): ShapeFact =>
  ({ day, source, costType, costUsd, employeeId: "a", department: "Eng", fullName: "A", entityKey: "a@x", model: "" });
const facts = [
  f("2026-09-01", "cursor", "seat", 30),
  f("2026-10-01", "cursor", "seat", 31),
  f("2026-11-01", "cursor", "seat", 30),
  f("2026-10-20", "vercel", "subscription", 50),
  f("2026-10-20", "anthropic", "metered", 100),
];

describe("factsInPeriod", () => {
  it("keeps the plain day filter for non-custom periods", () => {
    expect(factsInPeriod(facts, parsePeriod("2026-10", NOV))).toEqual([facts[1], facts[3], facts[4]]);
  });
  it("counts a whole month's bill exactly", () => {
    const seats = factsInPeriod(facts, customPeriod("2026-10-01", "2026-10-31", NOV)).filter((r) => r.costType === "seat");
    expect(seats).toEqual([facts[1]]);
  });
  it("counts each month's share of a cycle, and a mid-month plan charge whole", () => {
    const rows = factsInPeriod(facts, customPeriod("2026-10-15", "2026-11-14", NOV));
    expect(rows).toEqual([{ ...facts[1], costUsd: 17 }, { ...facts[2], costUsd: 14 }, facts[3], facts[4]]);
  });
  it("counts a range inside one month by its days", () => {
    expect(factsInPeriod(facts, customPeriod("2026-11-10", "2026-11-19", NOV))).toEqual([{ ...facts[2], costUsd: 10 }]);
  });
  it("leaves out a mid-month plan charge dated before the range", () => {
    expect(factsInPeriod(facts, customPeriod("2026-10-21", "2026-11-14", NOV)).some((r) => r.source === "vercel")).toBe(false);
  });
});
