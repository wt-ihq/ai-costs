import { afterEach, describe, expect, it } from "vitest";
import { isoToLocalDate, localDateToIso, initialSelection, pickerDefaultMonth, periodFromPick } from "./picker-dates";
import { customPeriod, parsePeriod, allTimePeriod } from "./period";

const NOV = new Date("2026-11-30T12:00:00Z");
const ORIGINAL_TZ = process.env.TZ;
afterEach(() => { process.env.TZ = ORIGINAL_TZ; });

describe.each(["UTC", "America/Los_Angeles", "Pacific/Kiritimati"])("picker dates in %s", (tz) => {
  it("round-trips a day through a local Date, DST changes included", () => {
    process.env.TZ = tz;
    // Guard: proves the zone switch took effect, so the test isn't silently running in UTC.
    expect(new Date(2026, 0, 15).getTimezoneOffset() === 0).toBe(tz === "UTC");
    for (const d of ["2026-10-15", "2026-03-08", "2026-11-01", "2026-12-31", "2026-01-01"]) {
      expect(localDateToIso(isoToLocalDate(d))).toBe(d);
      expect(isoToLocalDate(d).getDate()).toBe(Number(d.slice(8)));
    }
  });
  it("reads a late-evening local click as that calendar day", () => {
    process.env.TZ = tz;
    expect(localDateToIso(new Date(2026, 9, 15, 23, 59))).toBe("2026-10-15");
  });
});

describe("initialSelection", () => {
  it("preselects the period shown, ending no later than today", () => {
    expect(initialSelection(parsePeriod("2026-11", NOV), "2026-11-30")).toEqual({ from: "2026-11-01", to: "2026-11-30" });
    expect(initialSelection(parsePeriod("2026", NOV), "2026-11-30")).toEqual({ from: "2026-01-01", to: "2026-11-30" });
    expect(initialSelection(parsePeriod("2026-10", NOV), "2026-11-30")).toEqual({ from: "2026-10-01", to: "2026-10-31" });
    expect(initialSelection(parsePeriod("2026-11-03", NOV), "2026-11-30")).toEqual({ from: "2026-11-03", to: "2026-11-03" });
    expect(initialSelection(customPeriod("2026-10-15", "2026-11-14", NOV), "2026-11-30")).toEqual({ from: "2026-10-15", to: "2026-11-14" });
    expect(initialSelection(allTimePeriod("2025-03", NOV), "2026-11-30")).toEqual({ from: "2025-03-01", to: "2026-11-30" });
  });
});

describe("pickerDefaultMonth", () => {
  it("shows the range's months, ending on its last month", () => {
    expect(pickerDefaultMonth({ from: "2026-10-15", to: "2026-11-14" }, 2)).toBe("2026-10-01");
    expect(pickerDefaultMonth({ from: "2026-10-15", to: "2026-11-14" }, 1)).toBe("2026-11-01");
    expect(pickerDefaultMonth({ from: "2026-01-01", to: "2026-11-30" }, 2)).toBe("2026-10-01");
    expect(pickerDefaultMonth({ from: "2026-11-03", to: "2026-11-17" }, 2)).toBe("2026-11-01");
  });
});

describe("periodFromPick", () => {
  it("leaves the period alone when Apply is pressed without changing the selection", () => {
    // A "to date" cycle opens on 15–30 Nov; applying that must not shrink the cycle.
    const cycle = customPeriod("2026-11-15", "2026-12-14", NOV);
    const initial = initialSelection(cycle, "2026-11-30");
    expect(periodFromPick(cycle, initial, { from: "2026-11-15", to: "2026-11-30" }, NOV)).toBe(cycle);
    const month = parsePeriod("2026-10", NOV);
    expect(periodFromPick(month, initialSelection(month, "2026-11-30"), { from: "2026-10-01", to: "2026-10-31" }, NOV)).toBe(month);
  });
  it("makes a custom period from a changed selection", () => {
    const cycle = customPeriod("2026-11-15", "2026-12-14", NOV);
    expect(periodFromPick(cycle, initialSelection(cycle, "2026-11-30"), { from: "2026-11-15", to: "2026-11-20" }, NOV))
      .toEqual(customPeriod("2026-11-15", "2026-11-20", NOV));
    const month = parsePeriod("2026-10", NOV);
    expect(periodFromPick(month, initialSelection(month, "2026-11-30"), { from: "2026-10-15", to: "2026-11-14" }, NOV).anchor)
      .toBe("2026-10-15..2026-11-14");
  });
});
