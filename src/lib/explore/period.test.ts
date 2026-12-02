import { describe, expect, it } from "vitest";
import {
  parsePeriod, currentPeriod, allTimePeriod, stepPeriod, enumerateBuckets,
  canStepForward, canStepBack, highlightBucketLabel, customPeriod,
} from "./period";
import type { Period } from "./period";

const NOW = new Date("2026-06-17T12:00:00Z"); // June 2026, Q2

describe("allTimePeriod", () => {
  it("spans from the earliest data month to the end of the current month, no stepping", () => {
    const p = allTimePeriod("2025-05", NOW);
    expect(p).toMatchObject({ granularity: "all", anchor: "all", from: "2025-05-01", toExclusive: "2026-07-01", label: "All time", isCurrent: true });
    expect(canStepForward(p)).toBe(false);
    expect(canStepBack(p, "2025-05")).toBe(false);
  });
  it("enumerates monthly buckets across the full span with year-aware labels", () => {
    const b = enumerateBuckets(allTimePeriod("2025-05", NOW)); // May 2025 .. Jun 2026 = 14 months
    expect(b).toHaveLength(14);
    expect(b[0]).toMatchObject({ key: "2025-05", label: "May 25" });
    expect(b[13]).toMatchObject({ key: "2026-06", label: "Jun 26" });
  });
});

describe("parsePeriod", () => {
  it("parses a month and marks the current month to-date", () => {
    expect(parsePeriod("2026-06", NOW)).toMatchObject({
      granularity: "month", anchor: "2026-06",
      from: "2026-06-01", toExclusive: "2026-07-01",
      label: "June 2026", isCurrent: true,
    });
  });
  it("parses a past month (not current)", () => {
    expect(parsePeriod("2026-05", NOW)).toMatchObject({ label: "May 2026", isCurrent: false, from: "2026-05-01", toExclusive: "2026-06-01" });
  });
  it("parses a quarter (current contains today)", () => {
    expect(parsePeriod("2026-Q2", NOW)).toMatchObject({
      granularity: "quarter", anchor: "2026-Q2",
      from: "2026-04-01", toExclusive: "2026-07-01", label: "Q2 2026", isCurrent: true,
    });
  });
  it("parses a year", () => {
    expect(parsePeriod("2026", NOW)).toMatchObject({
      granularity: "year", from: "2026-01-01", toExclusive: "2027-01-01", label: "2026", isCurrent: true,
    });
  });
  it("falls back to the current month on missing/garbage input", () => {
    expect(parsePeriod(undefined, NOW)).toMatchObject({ granularity: "month", anchor: "2026-06" });
    expect(parsePeriod("not-a-period", NOW)).toMatchObject({ granularity: "month", anchor: "2026-06" });
  });
});

describe("currentPeriod", () => {
  it("returns the to-date period for each granularity", () => {
    expect(currentPeriod("quarter", NOW).anchor).toBe("2026-Q2");
    expect(currentPeriod("year", NOW).anchor).toBe("2026");
  });
});

describe("stepPeriod", () => {
  it("steps months across the year boundary", () => {
    expect(stepPeriod(parsePeriod("2026-01", NOW), -1, NOW).anchor).toBe("2025-12");
  });
  it("steps quarters across the year boundary", () => {
    expect(stepPeriod(parsePeriod("2026-Q1", NOW), -1, NOW).anchor).toBe("2025-Q4");
  });
  it("steps years", () => {
    expect(stepPeriod(parsePeriod("2026", NOW), -1, NOW).anchor).toBe("2025");
  });
});

describe("enumerateBuckets", () => {
  it("month -> one daily bucket per day", () => {
    const b = enumerateBuckets(parsePeriod("2026-06", NOW));
    expect(b).toHaveLength(30);
    expect(b[0]).toMatchObject({ key: "2026-06-01", label: "1" });
    expect(b[29].key).toBe("2026-06-30");
  });
  it("quarter -> 7-day buckets clipped to the period end", () => {
    const b = enumerateBuckets(parsePeriod("2026-Q2", NOW)); // Apr1..Jun30 = 91 days
    expect(b).toHaveLength(13);
    expect(b[0]).toMatchObject({ key: "2026-04-01", label: "Apr 1" });
    expect(b[12].toExclusive).toBe("2026-07-01"); // last bucket clipped
  });
  it("year -> 12 monthly buckets", () => {
    const b = enumerateBuckets(parsePeriod("2026", NOW));
    expect(b).toHaveLength(12);
    expect(b[0]).toMatchObject({ key: "2026-01", label: "Jan" });
    expect(b[11]).toMatchObject({ key: "2026-12", label: "Dec" });
  });
});

describe("stepping bounds", () => {
  it("canStepForward is false only for the current period", () => {
    expect(canStepForward(parsePeriod("2026-06", NOW))).toBe(false);
    expect(canStepForward(parsePeriod("2026-05", NOW))).toBe(true);
  });
  it("canStepBack stops at the earliest month with data", () => {
    expect(canStepBack(parsePeriod("2025-08", NOW), "2025-08")).toBe(false);
    expect(canStepBack(parsePeriod("2025-09", NOW), "2025-08")).toBe(true);
  });
});

// --- Week (ISO, Mon–Sun) and Day -------------------------------------------
// NOW is Wed 17 Jun 2026 → ISO week 2026-W25 (Mon 15 – Sun 21 Jun).

describe("week periods", () => {
  it("parses an ISO week as Mon–Sun and marks the current one", () => {
    expect(parsePeriod("2026-W25", NOW)).toMatchObject({
      granularity: "week", anchor: "2026-W25",
      from: "2026-06-15", toExclusive: "2026-06-22",
      label: "15–21 Jun 2026", isCurrent: true,
    });
  });
  it("parses a past week", () => {
    expect(parsePeriod("2026-W24", NOW)).toMatchObject({ from: "2026-06-08", label: "8–14 Jun 2026", isCurrent: false });
  });
  it("labels a week spanning two months", () => {
    // Mon 31 Aug – Sun 6 Sep 2026
    expect(parsePeriod("2026-W36", NOW).label).toBe("31 Aug – 6 Sep 2026");
  });
  it("handles W01 starting in the previous calendar year", () => {
    expect(parsePeriod("2026-W01", NOW)).toMatchObject({
      from: "2025-12-29", toExclusive: "2026-01-05", label: "29 Dec 2025 – 4 Jan 2026",
    });
  });
  it("handles a 53-week ISO year", () => {
    expect(parsePeriod("2026-W53", NOW)).toMatchObject({ from: "2026-12-28", toExclusive: "2027-01-04" });
  });
  it("steps by whole weeks across the year boundary", () => {
    expect(stepPeriod(parsePeriod("2026-W01", NOW), -1, NOW).anchor).toBe("2025-W52");
    expect(stepPeriod(parsePeriod("2026-W25", NOW), -1, NOW).anchor).toBe("2026-W24");
  });
  it("enumerates 7 daily buckets", () => {
    const b = enumerateBuckets(parsePeriod("2026-W25", NOW));
    expect(b).toHaveLength(7);
    expect(b[0]).toMatchObject({ key: "2026-06-15", label: "Mon 15", from: "2026-06-15", toExclusive: "2026-06-16" });
    expect(b[6]).toMatchObject({ key: "2026-06-21", label: "Sun 21" });
  });
  it("currentPeriod returns this week", () => {
    expect(currentPeriod("week", NOW).anchor).toBe("2026-W25");
  });
});

describe("day periods", () => {
  it("parses a day and marks today", () => {
    expect(parsePeriod("2026-06-17", NOW)).toMatchObject({
      granularity: "day", anchor: "2026-06-17",
      from: "2026-06-17", toExclusive: "2026-06-18",
      label: "17 Jun 2026", isCurrent: true,
    });
  });
  it("parses a past day", () => {
    expect(parsePeriod("2026-06-16", NOW)).toMatchObject({ label: "16 Jun 2026", isCurrent: false });
  });
  it("rejects an impossible date and falls back", () => {
    expect(parsePeriod("2026-13-40", NOW)).toMatchObject({ granularity: "month", anchor: "2026-06" });
    expect(parsePeriod("2026-02-30", NOW)).toMatchObject({ granularity: "month", anchor: "2026-06" });
  });
  it("steps by one day across a month boundary", () => {
    expect(stepPeriod(parsePeriod("2026-06-01", NOW), -1, NOW).anchor).toBe("2026-05-31");
    expect(stepPeriod(parsePeriod("2026-05-31", NOW), 1, NOW).anchor).toBe("2026-06-01");
  });
  it("enumerates the trailing 14 days, selected day last", () => {
    const b = enumerateBuckets(parsePeriod("2026-06-17", NOW));
    expect(b).toHaveLength(14);
    expect(b[13]).toMatchObject({ key: "2026-06-17", label: "17 Jun", toExclusive: "2026-06-18" });
    expect(b[0].key).toBe("2026-06-04");
  });
  it("currentPeriod returns today", () => {
    expect(currentPeriod("day", NOW).anchor).toBe("2026-06-17");
  });
});

describe("stepping bounds at day precision", () => {
  it("lets a day step back inside the earliest month", () => {
    expect(canStepBack(parsePeriod("2025-08-05", NOW), "2025-08")).toBe(true);
    expect(canStepBack(parsePeriod("2025-08-01", NOW), "2025-08")).toBe(false);
  });
  it("still stops months at the earliest month", () => {
    expect(canStepBack(parsePeriod("2025-08", NOW), "2025-08")).toBe(false);
  });
});

describe("highlightBucketLabel", () => {
  it("names the selected day's bucket, and nothing for other granularities", () => {
    expect(highlightBucketLabel(parsePeriod("2026-06-17", NOW))).toBe("17 Jun");
    expect(highlightBucketLabel(parsePeriod("2026-W25", NOW))).toBeUndefined();
    expect(highlightBucketLabel(parsePeriod("2026-06", NOW))).toBeUndefined();
  });
});

describe("custom periods", () => {
  const NOV = new Date("2026-11-30T12:00:00Z");
  const custom = (a: string) => parsePeriod(a, NOV, "year", { allowCustom: true });

  it("parses a billing cycle with an inclusive end", () => {
    expect(custom("2026-10-15..2026-11-14")).toEqual({
      granularity: "custom", anchor: "2026-10-15..2026-11-14",
      from: "2026-10-15", toExclusive: "2026-11-15",
      label: "15 Oct – 14 Nov 2026", isCurrent: false,
    });
  });
  it("keeps an end after today and marks the range current", () => {
    expect(custom("2026-11-15..2026-12-14")).toMatchObject({ toExclusive: "2026-12-15", isCurrent: true });
    expect(custom("2026-11-30..2026-11-30")).toMatchObject({ isCurrent: true, label: "30 Nov 2026" });
  });
  it("tightens labels like weeks do", () => {
    expect(custom("2026-11-03..2026-11-17").label).toBe("3–17 Nov 2026");
    expect(custom("2025-12-15..2026-01-14").label).toBe("15 Dec 2025 – 14 Jan 2026");
  });
  it("falls back on an impossible, reversed, future or malformed range", () => {
    for (const bad of ["2026-02-30..2026-03-05", "2026-11-14..2026-10-15", "2026-12-01..2026-12-05", "2026-10-15..", "2026-10-15...2026-11-14"]) {
      expect(custom(bad)).toMatchObject({ granularity: "year", anchor: "2026" });
    }
  });
  it("falls back on a range longer than ten years (a mistyped year)", () => {
    for (const bad of ["2026-01-01..9999-12-31", "2026-01-01..2206-11-14", "1900-01-01..2026-11-30", "2016-11-30..2026-11-30"]) {
      expect(custom(bad)).toMatchObject({ granularity: "year", anchor: "2026" });
    }
    expect(custom("2016-12-01..2026-11-30")).toMatchObject({ granularity: "custom", toExclusive: "2026-12-01" });
  });
  it("ignores a custom anchor unless the caller opts in", () => {
    expect(parsePeriod("2026-10-15..2026-11-14", NOV)).toMatchObject({ granularity: "month", anchor: "2026-11" });
  });
  it("customPeriod round-trips through its anchor", () => {
    const p = customPeriod("2026-10-15", "2026-11-14", NOV);
    expect(custom(p.anchor)).toEqual(p);
  });
});

describe("stepping custom ranges", () => {
  const NOV = new Date("2026-11-30T12:00:00Z");
  const c = (from: string, to: string) => customPeriod(from, to, NOV);
  const step = (p: Period, dir: -1 | 1) => stepPeriod(p, dir, NOV).anchor;

  it("steps a billing cycle by whole months", () => {
    expect(step(c("2026-10-15", "2026-11-14"), -1)).toBe("2026-09-15..2026-10-14");
    expect(step(c("2026-10-15", "2026-11-14"), 1)).toBe("2026-11-15..2026-12-14");
  });
  it("steps multi-month ranges and whole calendar months by their month count", () => {
    expect(step(c("2026-02-01", "2026-04-30"), 1)).toBe("2026-05-01..2026-07-31");
    expect(step(c("2026-02-01", "2026-04-30"), -1)).toBe("2025-11-01..2026-01-31");
    expect(step(c("2026-10-01", "2026-10-31"), -1)).toBe("2026-09-01..2026-09-30");
  });
  it("steps other ranges by their length in days", () => {
    expect(step(c("2026-11-03", "2026-11-16"), -1)).toBe("2026-10-20..2026-11-02");
    expect(step(c("2026-11-03", "2026-11-16"), 1)).toBe("2026-11-17..2026-11-30");
    expect(step(c("2026-11-10", "2026-11-10"), -1)).toBe("2026-11-09..2026-11-09");
  });
  it("clamps a cycle starting on the 31st and stays contiguous", () => {
    expect(step(c("2026-01-31", "2026-02-27"), 1)).toBe("2026-02-28..2026-03-27");
    expect(step(c("2026-01-31", "2026-02-27"), -1)).toBe("2025-12-31..2026-01-30");
  });
  it("round-trips month cycles starting on days 1–28", () => {
    for (let d = 1; d <= 28; d++) {
      const end = new Date(Date.UTC(2026, 3, d - 1)).toISOString().slice(0, 10); // day before 2026-04-d
      const p = c(`2026-03-${String(d).padStart(2, "0")}`, end);
      expect(stepPeriod(stepPeriod(p, 1, NOV), -1, NOV)).toEqual(p);
    }
  });
  it("stepping forward from an old cycle stops at the one containing today", () => {
    let p = c("2026-06-15", "2026-07-14");
    while (canStepForward(p)) {
      const next = stepPeriod(p, 1, NOV);
      expect(next.from).toBe(p.toExclusive);
      p = next;
    }
    expect(p).toMatchObject({ anchor: "2026-11-15..2026-12-14", isCurrent: true });
  });
  it("stops stepping back at the earliest month with data", () => {
    expect(canStepBack(c("2026-05-01", "2026-05-31"), "2026-05")).toBe(false);
  });
});

describe("custom range buckets", () => {
  const NOV = new Date("2026-11-30T12:00:00Z");
  const c = (from: string, to: string) => customPeriod(from, to, NOV);

  it("one bar per day up to 62 days", () => {
    const b = enumerateBuckets(c("2026-10-15", "2026-11-14"));
    expect(b).toHaveLength(31);
    expect(b[0]).toEqual({ key: "2026-10-15", label: "15 Oct", from: "2026-10-15", toExclusive: "2026-10-16" });
    expect(b[30].key).toBe("2026-11-14");
    expect(enumerateBuckets(c("2026-09-01", "2026-11-01"))).toHaveLength(62);
  });
  it("one bar per 7 days up to 182 days, last one clipped", () => {
    const b = enumerateBuckets(c("2026-06-15", "2026-09-14")); // 92 days
    expect(b).toHaveLength(14);
    expect(b[0]).toMatchObject({ key: "2026-06-15", label: "Jun 15" });
    expect(b[13]).toMatchObject({ from: "2026-09-14", toExclusive: "2026-09-15" });
    expect(enumerateBuckets(c("2026-09-01", "2026-11-02"))).toHaveLength(9); // 63 days
    expect(enumerateBuckets(c("2026-01-01", "2026-07-01"))).toHaveLength(26); // 182 days
  });
  it("one bar per calendar month beyond 182 days, ends clipped", () => {
    const b = enumerateBuckets(c("2025-12-15", "2026-11-14"));
    expect(b).toHaveLength(12);
    expect(b[0]).toEqual({ key: "2025-12", label: "Dec 25", from: "2025-12-15", toExclusive: "2026-01-01" });
    expect(b[11]).toEqual({ key: "2026-11", label: "Nov 26", from: "2026-11-01", toExclusive: "2026-11-15" });
    expect(enumerateBuckets(c("2026-01-01", "2026-07-02"))).toHaveLength(7); // 183 days
  });
});
