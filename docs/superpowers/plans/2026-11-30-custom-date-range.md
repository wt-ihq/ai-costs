# Custom Date Range on Explore — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Custom option in Explore's period selector opens a calendar; any start–end range (e.g. a billing cycle 15 Oct – 14 Nov) drives every Explore panel, lives in the URL, and steps ‹ › to the previous/next range of the same shape.

**Architecture:** A new `"custom"` granularity in the pure period model (`src/lib/explore/period.ts`) — parsing, labels, stepping, trend buckets — consumed by the existing client-side shapers, which already re-derive every panel from the in-memory scope. One new pure helper pro-rates calendar-month seats & subscriptions for custom ranges so totals agree with the chart. One new client component (`range-picker.tsx`) wraps DayPicker in a hand-rolled popover. Separately, Vercel's plan/tax lines stop being spread across the month on every chart.

**Tech Stack:** Next.js 16 App Router, React 19, TypeScript, Tailwind v4, vitest (node environment, `src/**/*.test.ts` only — components have no unit tests here), `@daypicker/react` 10.0.2.

**Spec:** `docs/superpowers/specs/2026-11-24-custom-date-range-design.md` — read it first; this plan argues from it.

## Global Constraints

- All period dates are UTC `YYYY-MM-DD` strings; every window is exclusive-end (`[from, toExclusive)`). The URL anchor is `YYYY-MM-DD..YYYY-MM-DD` with an **inclusive** end.
- Never call `toISOString()` on a date that came from the picker; convert only through the Task 6 helpers.
- Dependency: `@daypicker/react` pinned **exactly** at `10.0.2` (`npm install --save-exact`). No other new dependency.
- Custom is opt-in: only Explore (Company, team, person) shows it and parses it. OpenRouter, API Platforms and Cursor models views are not edited.
- Day / Week / Month / Quarter / Year / All time keep the plain day filter for totals; every existing test must pass (only the fixture day change in Task 4 is allowed).
- No database, query or cache-shape change: `CACHE_VERSION` stays as is.
- Before each commit: `npm run test` passes; before the final commit also `npm run lint` and `CI=true npm run build`.
- Commit messages end with the `Co-Authored-By:` trailer CLAUDE.md specifies, naming the model actually doing the work.
- Work on branch `custom-date-range` off `main` (worktree created at execution time). `main` has uncommitted scorecard-fitting changes (`scorecards.tsx`, `fit-text.ts`, `changelog.ts`) — leave them alone; they are not part of this branch. Nothing merges or deploys without the user asking.

## Review Focus

1. **A user west or far east of UTC picks 15 Oct** → the URL and every panel say 2026-10-15, not the 14th or 16th. Pinned in Task 6 (tests run under `America/Los_Angeles` and `Pacific/Kiritimati`).
2. **A Custom link pasted into the OpenRouter / API Platforms / Cursor models page** → that page falls back to its default period, as with any bad value. Pinned in Task 1 ("ignores a custom anchor unless the caller opts in").
3. **Pressing › repeatedly from an old cycle** → lands on the cycle containing today ("to date") and stops; never a future range, never a gap. Pinned in Task 2.
4. **Picking exactly one calendar month as Custom** → identical totals, breakdown and rankings to the Month view. Pinned in Task 5.
5. **A drill-down or shared link** → the custom anchor parses back to an identical period. Pinned in Task 1 ("customPeriod round-trips through its anchor").

Not unit-testable (no component tests in this repo), so checked by hand in Task 7: clicking the same day twice gives a one-day range that Apply accepts; the popover fits a 375 px-wide screen without horizontal scroll.

---

### Task 1: Custom periods — parse, label, current

**Files:**
- Modify: `src/lib/explore/period.ts`
- Modify: `src/components/explore/period-control.tsx:6` (type of `GRANS` only)
- Test: `src/lib/explore/period.test.ts`

**Interfaces:**
- Produces:
  - `type Granularity = "day" | "week" | "month" | "quarter" | "year" | "all" | "custom"`
  - `interface ParseOptions { allowCustom?: boolean }`
  - `parsePeriod(param: string | undefined, now: Date, fallback: Exclude<Granularity, "all" | "custom"> = "month", opts: ParseOptions = {}): Period`
  - `customPeriod(from: string, toInclusive: string, now: Date): Period` — no validation; callers pass `from <= toInclusive`.
  - `currentPeriod(g: Exclude<Granularity, "custom">, now: Date): Period`
  - `shiftDays(d: string, n: number): string` — now exported (Task 6 uses it).

- [ ] **Step 0: Commit the spec and this plan as the branch's first commit**

```bash
git add docs/superpowers/specs/2026-11-24-custom-date-range-design.md docs/superpowers/plans/2026-11-30-custom-date-range.md
git commit -m "docs: custom date range design and plan"
```

- [ ] **Step 1: Write the failing tests** (append to `period.test.ts`; import `customPeriod`)

```ts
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
  it("ignores a custom anchor unless the caller opts in", () => {
    expect(parsePeriod("2026-10-15..2026-11-14", NOV)).toMatchObject({ granularity: "month", anchor: "2026-11" });
  });
  it("customPeriod round-trips through its anchor", () => {
    const p = customPeriod("2026-10-15", "2026-11-14", NOV);
    expect(custom(p.anchor)).toEqual(p);
  });
});
```

- [ ] **Step 2: Run and confirm failure** — `npx vitest run src/lib/explore/period.test.ts` → FAIL (`customPeriod` is not exported / 4th argument ignored).

- [ ] **Step 3: Implement in `period.ts`**
  - Add `"custom"` to `Granularity`; `ParseOptions`; `customPeriod` building `{ granularity: "custom", anchor: \`${from}..${toInclusive}\`, from, toExclusive: shiftDays(toInclusive, 1), label: rangeLabel(from, toInclusive), isCurrent: from <= today && today < toExclusive }`.
  - Generalise `weekLabel` into private `rangeLabel(from: string, toInclusive: string)`: same day → `longDay(from)`; same month → `3–17 Nov 2026`; same year → `15 Oct – 14 Nov 2026`; otherwise both `longDay`s. `weekLabel(monday)` becomes `rangeLabel(monday, shiftDays(monday, 6))` (existing week label tests are the guard).
  - `parsePeriod`: when `opts.allowCustom`, first try `/^(\d{4}-\d{2}-\d{2})\.\.(\d{4}-\d{2}-\d{2})$/`; accept only if both halves pass the existing round-trip guard, start ≤ end and start ≤ today (UTC, from `now`); otherwise fall back (do not fall through to the day branch).
  - Narrow `currentPeriod`'s parameter type; in `period-control.tsx` type `GRANS` as `{ g: Exclude<Granularity, "custom">; label: string }[]` so it still compiles.

- [ ] **Step 4: Run and confirm pass** — `npx vitest run src/lib/explore/period.test.ts` → all PASS (old week/day/month tests included). Then `npx tsc --noEmit -p .` shows no new errors (the pre-existing `cursor.test.ts(43,12)` error is known and unrelated).

- [ ] **Step 5: Commit** — `git add src/lib/explore/period.ts src/lib/explore/period.test.ts src/components/explore/period-control.tsx && git commit -m "feat(explore): custom period model — parse, label, current"`

---

### Task 2: Stepping custom ranges

**Files:**
- Modify: `src/lib/explore/period.ts` (`stepPeriod`)
- Test: `src/lib/explore/period.test.ts`

**Interfaces:**
- Consumes: `customPeriod`, `shiftDays` (Task 1).
- Produces: `stepPeriod(p, dir, now)` handles `"custom"`, returning a `"custom"` period. Trends (Task 5) relies on `stepPeriod(p, -1)` being the immediately preceding range.

- [ ] **Step 1: Write the failing tests**

```ts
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
```

(`Period` needs importing as a type in the test file.)

- [ ] **Step 2: Run and confirm failure** — `npx vitest run src/lib/explore/period.test.ts` → the new tests FAIL (custom currently falls through to the year branch).

- [ ] **Step 3: Implement the custom branch of `stepPeriod`**
  - Private `addMonthsClamped(day: string, n: number): string` — same day-of-month n months on, clamped to the target month's length.
  - Private `wholeMonths(from: string, toExclusive: string): number | null` — `N = month difference`; return N when `N >= 1 && addMonthsClamped(from, N) === toExclusive`, else null.
  - Contiguous steps (spec, Stepping): forward → `newFrom = toExclusive`, `newToExclusive = N ? addMonthsClamped(toExclusive, N) : shiftDays(toExclusive, L)`; back → `newToExclusive = from`, `newFrom = N ? addMonthsClamped(from, -N) : shiftDays(from, -L)`, where `L` = length in days. Return `customPeriod(newFrom, shiftDays(newToExclusive, -1), now)`.
  - `canStepBack` / `canStepForward` are unchanged.

- [ ] **Step 4: Run and confirm pass** — same command → PASS.

- [ ] **Step 5: Commit** — `git commit -am "feat(explore): step custom ranges by months or days, contiguously"`

---

### Task 3: Trend buckets for custom ranges

**Files:**
- Modify: `src/lib/explore/period.ts` (`enumerateBuckets`, new `customBucketGrain`)
- Modify: `src/lib/explore/shape.ts:188-195` (`bucketKey`)
- Test: `src/lib/explore/period.test.ts`, `src/lib/explore/shape.test.ts`

**Interfaces:**
- Produces:
  - `export const CUSTOM_DAILY_MAX_DAYS = 62; export const CUSTOM_WEEKLY_MAX_DAYS = 182;`
  - `customBucketGrain(p: Pick<Period, "from" | "toExclusive">): "day" | "week" | "month"` (≤ 62 days → day, ≤ 182 → week, else month)
  - Bucket keys for custom: day grain `YYYY-MM-DD`; week grain the bucket's `from`; month grain `YYYY-MM`.

- [ ] **Step 1: Write the failing tests**

In `period.test.ts`:

```ts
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
```

In `shape.test.ts` (import `customPeriod`; add a helper next to the fixtures — Task 4 reuses it):

```ts
const factOf = (day: string, source: ShapeFact["source"], costType: ShapeFact["costType"], costUsd: number): ShapeFact =>
  ({ day, source, costType, costUsd, employeeId: "a", department: "Eng", fullName: "A", entityKey: "a@x", model: "" });
```

```ts
  it("custom range: daily bars, 1st-dated seats spread, totals preserved", () => {
    const NOV = new Date("2026-11-30T12:00:00Z");
    const t = trendForPeriod(
      [factOf("2026-10-01", "cursor", "seat", 31), factOf("2026-11-01", "cursor", "seat", 30), factOf("2026-10-20", "anthropic", "metered", 100)],
      customPeriod("2026-10-15", "2026-11-14", NOV), "vendor",
    );
    expect(t).toHaveLength(31);
    expect(t.find((p) => p.label === "15 Oct")?.cursor).toBeCloseTo(1, 6);
    expect(t.find((p) => p.label === "1 Nov")?.cursor).toBeCloseTo(1, 6);
    expect(t.find((p) => p.label === "20 Oct")?.anthropic).toBe(100);
    expect(t.reduce((s, p) => s + ((p.cursor as number) ?? 0), 0)).toBeCloseTo(31, 6);
  });
  it("custom weekly and monthly bars key facts into the right bucket", () => {
    const NOV = new Date("2026-11-30T12:00:00Z");
    const weekly = trendForPeriod([factOf("2026-09-14", "anthropic", "metered", 70)], customPeriod("2026-06-15", "2026-09-14", NOV), "vendor");
    expect(weekly[13].anthropic).toBe(70);
    const monthly = trendForPeriod([factOf("2025-12-20", "anthropic", "metered", 9)], customPeriod("2025-12-15", "2026-11-14", NOV), "vendor");
    expect(monthly[0].anthropic).toBe(9);
  });
```

- [ ] **Step 2: Run and confirm failure** — `npx vitest run src/lib/explore/period.test.ts src/lib/explore/shape.test.ts` → new tests FAIL.

- [ ] **Step 3: Implement**
  - `enumerateBuckets` custom branch by `customBucketGrain`: day grain labels like the Day view (`15 Oct`); week grain is the quarter loop (7-day steps from `from`, last clipped, label `Jun 15`); month grain is the All time loop starting at `from`'s month with the first bucket's `from` = `p.from` and the last bucket's `toExclusive` = `p.toExclusive` (labels `Dec 25`).
  - `bucketKey`: for `"custom"`, day grain → `day`; month grain → `day.slice(0, 7)`; week grain → fall through to the existing 7-day index code (it is relative to `period.from` and clamps into the clipped last bucket).

- [ ] **Step 4: Run and confirm pass** — same command → PASS.

- [ ] **Step 5: Commit** — `git commit -am "feat(explore): trend buckets for custom ranges (daily / 7-day / monthly)"`

---

### Task 4: Vercel plan & tax charges sit on their charge day

**Files:**
- Modify: `src/lib/explore/shape.ts` (new `isSpreadMonthlyFact`; `trendForPeriod` amortize condition)
- Modify: `src/lib/explore/shape.test.ts:13`, `src/lib/explore/build.test.ts:8` (fixture day)
- Test: `src/lib/explore/shape.test.ts`

**Interfaces:**
- Produces: `isSpreadMonthlyFact(f: ShapeFact): boolean` — `isMonthlyLevelFact(f) && f.day.endsWith("-01")`. Task 5's pro-rating uses it. `isMonthlyLevelFact` keeps its meaning and its other callers (projection, `vendorFixedShare`, Trends' in-progress branch) are not changed.

- [ ] **Step 1: Move the shared fixture seat to the 1st** — in both `shape.test.ts:13` and `build.test.ts:8` change `day: "2026-05-03"` to `day: "2026-05-01"` (real seat facts are always dated the 1st; the quarter test's "spread across May AND June weeks" assertion depends on it once the rule below lands). Update the `// only the 2026-05-03 row` comment in `shape.test.ts`. Run `npx vitest run src/lib/explore` → still all PASS.

- [ ] **Step 2: Write the failing tests** (import `isSpreadMonthlyFact`)

```ts
describe("isSpreadMonthlyFact", () => {
  it("is a seat or subscription dated the 1st", () => {
    expect(isSpreadMonthlyFact(factOf("2026-06-01", "cursor", "seat", 40))).toBe(true);
    expect(isSpreadMonthlyFact(factOf("2026-06-15", "vercel", "subscription", 50))).toBe(false);
    expect(isSpreadMonthlyFact(factOf("2026-06-01", "anthropic", "metered", 5))).toBe(false);
  });
});
```

and inside `describe("trendForPeriod")`:

```ts
  it("week view: a mid-month Vercel plan charge sits on its day; a 1st-dated seat is still spread", () => {
    const t = trendForPeriod(
      [factOf("2026-06-15", "vercel", "subscription", 50), factOf("2026-06-01", "cursor", "seat", 30)],
      parsePeriod("2026-W25", new Date("2026-06-30T12:00:00Z")), "vendor",
    );
    expect(t[0]).toMatchObject({ label: "Mon 15", vercel: 50 });
    expect(t.slice(1).every((p) => p.vercel === undefined)).toBe(true);
    expect(t.every((p) => Math.abs((p.cursor as number) - 1) < 1e-9)).toBe(true);
  });
```

- [ ] **Step 3: Run and confirm failure** — `npx vitest run src/lib/explore/shape.test.ts` → FAIL (`isSpreadMonthlyFact` missing; Vercel spread at 50/30 a day).

- [ ] **Step 4: Implement** — add `isSpreadMonthlyFact` beside `isMonthlyLevelFact` (doc comment: Vercel's FOCUS Purchase/Tax lines are dated by `ChargePeriodStart`, any day, and count on that day); in `trendForPeriod` replace `isMonthlyLevelFact(r)` in the amortize branch with `isSpreadMonthlyFact(r)`, and update the function's doc comment.

- [ ] **Step 5: Run and confirm pass** — `npx vitest run src/lib/explore` → all PASS.

- [ ] **Step 6: Commit** — `git commit -am "fix(explore): Vercel plan and tax charges show on their charge day, not spread over the month"`

---

### Task 5: Pro-rated period facts for custom ranges, wired into every panel

**Files:**
- Create: `src/lib/explore/period-facts.ts`
- Modify: `src/lib/explore/build.ts:49` (`cur`)
- Modify: `src/lib/explore/trends.ts:142-150` (non-in-progress branch; `coarse`)
- Modify: `src/lib/explore/project.ts:255` (`projectPeriodEnd` guard)
- Test: `src/lib/explore/period-facts.test.ts`, `src/lib/explore/build.test.ts`, `src/lib/explore/trends.test.ts`

**Interfaces:**
- Consumes: `isSpreadMonthlyFact` (Task 4), `customPeriod` (Task 1), `stepPeriod` custom (Task 2).
- Produces: `factsInPeriod(facts: ShapeFact[], period: Pick<Period, "granularity" | "from" | "toExclusive">): ShapeFact[]`
  - non-custom: exactly `facts.filter(r => r.day >= from && r.day < toExclusive)`.
  - custom: a spread fact whose month overlaps the range is returned as `{ ...r, costUsd: r.costUsd * overlapDays / daysInMonth }` (compute in that order; `day` and every other field unchanged); a spread fact with no overlap is dropped; every other fact is kept iff its day is in range. Input order preserved.

- [ ] **Step 1: Write the failing tests** — `period-facts.test.ts`:

```ts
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
```

In `build.test.ts` (import `customPeriod`):

```ts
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
```

In `trends.test.ts` (NOW there is 2026-09-11; import `customPeriod`):

```ts
  it("compares a billing cycle with the previous cycle, seats pro-rated on both sides", () => {
    const scope = companyScope([
      fact("2026-07-20", 100), fact("2026-06-20", 40),
      fact("2026-07-01", 31, { source: "cursor", costType: "seat", entityKey: "a@x", model: "" }),
    ]);
    const t = buildTrends(scope, customPeriod("2026-07-15", "2026-08-14", NOW), NOW)!;
    expect(t).toMatchObject({ priorLabel: "15 Jun – 14 Jul 2026", truncatedDays: null });
    expect(t.current).toBeCloseTo(117, 6); // 100 + 17/31 of July's seat
    expect(t.prior).toBeCloseTo(54, 6);    // 40 + 14/31 of July's seat
  });
  it("lists notable days on custom ranges of 28 days or more only", () => {
    const facts = ["03", "04", "05", "06", "07"].map((d) => fact(`2026-08-${d}`, 10)).concat(fact("2026-08-21", 100, bob));
    expect(buildTrends(companyScope(facts), customPeriod("2026-08-01", "2026-08-31", NOW), NOW)!.notableDays).toHaveLength(1);
    expect(buildTrends(companyScope(facts), customPeriod("2026-08-15", "2026-08-27", NOW), NOW)!.notableDays).toEqual([]);
  });
```

- [ ] **Step 2: Run and confirm failure** — `npx vitest run src/lib/explore` → new tests FAIL (module missing; custom totals use the plain filter; projection not null; custom not coarse).

- [ ] **Step 3: Implement**
  - `period-facts.ts` as specified in Interfaces.
  - `build.ts`: `const cur = factsInPeriod(scope.facts, period);` (drop the now-unused `inPeriod` helper).
  - `trends.ts`: non-in-progress branch → `cur = factsInPeriod(scope.facts, period)`, `prev = factsInPeriod(scope.facts, prior)`; in-progress branch unchanged. `coarse` also true when `period.granularity === "custom" && daysBetween(period.from, period.toExclusive) >= 28`.
  - `project.ts`: `projectPeriodEnd` returns null for `"custom"` alongside day/week (comment: a custom range has no month-model end to project).

- [ ] **Step 4: Run and confirm pass** — `npx vitest run src/lib/explore` → all PASS.

- [ ] **Step 5: Commit** — `git add src/lib/explore && git commit -m "feat(explore): pro-rate calendar-month seats and subscriptions on custom ranges"`

---

### Task 6: Picker date helpers (timezone-safe)

**Files:**
- Create: `src/lib/explore/picker-dates.ts`
- Test: `src/lib/explore/picker-dates.test.ts`

**Interfaces:**
- Consumes: `shiftDays`, `Period` (Task 1).
- Produces:
  - `isoToLocalDate(iso: string): Date` — `new Date(y, m - 1, d)`.
  - `localDateToIso(d: Date): string` — from `getFullYear/getMonth/getDate`, zero-padded.
  - `initialSelection(period: Period, today: string): { from: string; to: string }` — `from = period.from`, `to = min(shiftDays(period.toExclusive, -1), today)`.
  - `pickerDefaultMonth(sel: { from: string; to: string }, months: 1 | 2): string` — first day (`YYYY-MM-01`) of the later of `from`'s month and (`to`'s month minus `months − 1`).

- [ ] **Step 1: Write the failing tests**

```ts
import { afterEach, describe, expect, it } from "vitest";
import { isoToLocalDate, localDateToIso, initialSelection, pickerDefaultMonth } from "./picker-dates";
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
```

- [ ] **Step 2: Run and confirm failure** — `npx vitest run src/lib/explore/picker-dates.test.ts` → FAIL (module missing).

- [ ] **Step 3: Implement `picker-dates.ts`** per Interfaces (a header comment: the picker works in local `Date`s, the dashboard in UTC strings; this file is the only crossing point).

- [ ] **Step 4: Run and confirm pass** — same command → PASS in all three zones.

- [ ] **Step 5: Commit** — `git add src/lib/explore/picker-dates.ts src/lib/explore/picker-dates.test.ts && git commit -m "feat(explore): timezone-safe date helpers for the range picker"`

---

### Task 7: The range picker, Explore wiring, changelog

**Files:**
- Modify: `package.json`, `package-lock.json` (dependency)
- Modify: `src/app/globals.css` (DayPicker stylesheet + theme variables — or `classNames`, builder's choice per spec)
- Create: `src/components/explore/range-picker.tsx`
- Modify: `src/components/explore/period-control.tsx` (`allowCustom` prop, Custom segment)
- Modify: `src/components/explore/explore-view.tsx:124,145-150,168`
- Modify: `src/lib/changelog.ts` (new first entry)

**Interfaces:**
- Consumes: `customPeriod`, `parsePeriod(..., { allowCustom: true })` (Task 1); everything in `picker-dates.ts` (Task 6).
- Produces:
  - `RangePicker({ period, earliest, onApply }: { period: Period; earliest: string; onApply: (p: Period) => void })` — renders the **Custom** segment button and its popover.
  - `PeriodControl` gains `allowCustom?: boolean` (default false — the other four views are untouched and show no Custom).

- [ ] **Step 1: Add the dependency** — `npm install --save-exact @daypicker/react@10.0.2`. Expected: `package.json` lists `"@daypicker/react": "10.0.2"` (no caret).

- [ ] **Step 2: Build `range-picker.tsx`** ("use client")
  - Button labelled **Custom**, styled as the last segment of the existing segmented control; active style (`bg-accent/20 text-accent`) when `period.granularity === "custom"`; `aria-haspopup="dialog"`, `aria-expanded`.
  - Opening resets the draft to `initialSelection(period, todayUtc)` (`todayUtc = new Date().toISOString().slice(0, 10)` — UTC now, not a picker date) and opens on `pickerDefaultMonth(draft, months)`.
  - `<DayPicker mode="range" resetOnSelect weekStartsOn={1} numberOfMonths={months} selected={…} onSelect={…} disabled={[{ before: isoToLocalDate(\`${earliest}-01\`) }, { after: isoToLocalDate(todayUtc) }]} startMonth={isoToLocalDate(\`${earliest}-01\`)} endMonth={isoToLocalDate(todayUtc)} />`, with `months` = 2 when `window.matchMedia("(min-width: 640px)")` matches, else 1 — read when the popover opens (the popover never renders on the server, so there is no hydration mismatch).
  - **Apply** (disabled until the draft has both `from` and `to`) → `onApply(customPeriod(localDateToIso(from), localDateToIso(to), new Date()))` and close. **Cancel**, Escape and a `mousedown` outside the root close without calling `onApply` (outside-click pattern from `components/whats-new.tsx`). Popover `role="dialog"`, `aria-label="Choose a date range"`; focus moves into it on open and back to the Custom button on close.
  - Theme with the dashboard tokens (`var(--accent)`, `var(--surface)`, `var(--surface-2)`, `var(--border)`, `var(--muted)`, `var(--foreground)`) so both themes read correctly; compact day cells (about 36 px) to suit the dashboard.

- [ ] **Step 3: Wire it in**
  - `period-control.tsx`: when `allowCustom`, render `<RangePicker period={period} earliest={earliest} onApply={onChange} />` after the six granularity buttons, inside the same segmented group. The stepper is unchanged (it already shows the label, "· to date" and ‹ › for custom).
  - `explore-view.tsx`: `parsePeriod(initialPeriodParam, new Date(), "year", { allowCustom: true })`; `<PeriodControl allowCustom … />`; `showProjection` returns false for `"custom"`.

- [ ] **Step 4: Changelog** — new first entry in `CHANGELOG`, dated the day this ships, plain language. Title `Pick any date range on Explore`; items:
  - "Explore's period picker has a new Custom option: choose any start and end date on a calendar — a billing cycle like 15 Oct – 14 Nov — and every total, chart and ranking shows that span. ‹ and › step to the previous and next cycle."
  - "On a custom range, seats and subscriptions count for the share of their month that falls inside it."
  - "Vercel's plan and tax charges now show on the day Vercel charged them, instead of being spread across the month."

- [ ] **Step 5: Visual check** — local `/explore` needs the local Supabase (`.env.local` → `127.0.0.1:55321`); if it isn't running, add a temporary route `src/app/preview-period/page.tsx` (outside `(dashboard)`) that renders `PeriodControl allowCustom` with period state, then capture headless-Chrome screenshots (`--virtual-time-budget=60000 --run-all-compositor-stages-before-draw`) at 1280 px and 375 px wide, light and dark. Check: two months on desktop, one on phone, no horizontal page scroll at 375 px; future days and days before `earliest` greyed and unclickable; clicking the same day twice gives a one-day range and Apply accepts it; Apply puts `?period=YYYY-MM-DD..YYYY-MM-DD` in the URL and the stepper shows the range label; Escape and an outside click close without change. **Delete the preview route** before committing.

- [ ] **Step 6: Run tests, lint and build** — `npm run test` → all PASS; `npm run lint` → no errors; `CI=true npm run build` → succeeds.

- [ ] **Step 7: Commit** — `git add package.json package-lock.json src/app/globals.css src/components/explore src/lib/changelog.ts && git status --short` (expect no `preview-period`), then `git commit -m "feat(explore): Custom date range picker on Explore"`

---

### Task 8: Whole-branch verification

- [ ] **Step 1:** `npm run test` → all PASS; `npm run lint` → clean; `CI=true npm run build` → succeeds.
- [ ] **Step 2:** `git status --short` → clean; `git log --oneline main..` lists the commits from Tasks 1–7; `git diff main --stat` touches no file under `src/lib/queries/`, `src/lib/ingest/` or any migration, and `CACHE_VERSION` is unchanged.
- [ ] **Step 3:** Report to the user with the screenshots from Task 7. Do not merge or deploy.
