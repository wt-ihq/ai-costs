# Custom date range on Explore — design

Date: 2026-11-24 · Status: draft for approval

## Why

When a vendor bill comes in high, an admin wants to open Explore for exactly
that bill's dates — which often run mid-month to mid-month (a billing cycle,
not a calendar month) — and see which teams, people and tools drove it, and
how it compares with the period before. Today the period selector only offers
Day / Week / Month / Quarter / Year / All time, so a cycle like 15 Oct – 14 Nov
can't be shown.

Success: pick the bill's dates on a calendar, and every panel on the page
(totals, trend, breakdown, trends, rankings) shows that span; one click on ‹
shows the previous cycle to compare.

## Goals

- A **Custom** option in Explore's period selector that opens a **calendar
  date-range picker** (decided: a picker, not typed date fields).
- Works on all three Explore scopes: Company, team (`[team]`), person
  (`[team]/[person]`), with the vendor chips and By vendor / By cost type
  toggle exactly as now.
- The range lives in the URL (`?period=…`), so drill-down links and shared
  links keep it.
- ‹ › steps to the previous / next range of the same shape (see Stepping).

## Non-goals

- Ready-made vendor billing-cycle ranges ("Cursor cycle") — decided against
  for now; typed-in dates on a calendar plus month-stepping cover it.
- Custom on the OpenRouter, API Platforms and Cursor models pages. They share
  `PeriodControl` and `parsePeriod` but have their own shapers
  (`openrouter/shape.ts`, `cursor-models/shape.ts`, the API Platforms view);
  they keep their current selector with no Custom button. Follow-up.
- Changing how Day / Week count seats & subscriptions dated the 1st (they
  keep today's behaviour). The one change outside Custom is Vercel's plan and
  tax charges, which every chart will show on their charge day (see Seats &
  subscriptions).
- Slack digests, notify schedule, readiness — untouched (`notify/schedule.ts`
  calls `parsePeriod` with a round-trip check that a custom anchor never
  passes, which is correct).

## Anti-goals (would be a failure even if it "works")

- Totals cards that disagree with the trend chart for the same range.
- A picker that lets you choose days in the future or before the first data.
- Breaking any existing period URL or drill-down link.
- Off-by-one dates from timezone conversion (see Dates & timezones).

## Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A (chosen)** | **react-day-picker** range calendar in a hand-rolled popover (same pattern as `components/whats-new.tsx`) | Shows the whole range highlighted across two months; disabled days, keyboard and screen-reader support built in; styled with the dashboard tokens. One small, widely used dependency. |
| B | Hand-built calendar | No dependency, full control — but a few hundred lines of date and keyboard handling to write, test and maintain. |
| C | Two native `<input type="date">` fields | Near-zero code (matches Imports) — but two separate calendars, the range is never shown as one block, look differs by browser. Rejected: seeing a mid-month cycle as one stretch is the point. |

The user picked A.

## What the user sees

```
Day  Week  Month  Quarter  Year  All time  [Custom]   ‹  15 Oct – 14 Nov 2026  ›
                                            ┌───────────────────────────────────────┐
                                            │  October 2026        November 2026    │
                                            │  Mo Tu We Th Fr Sa Su  Mo Tu …        │
                                            │  …  [15 ████████████  ██████ 14] …    │
                                            │                 Cancel   [Apply]      │
                                            └───────────────────────────────────────┘
```

- **Custom** button at the end of the segmented control. Clicking it opens a
  popover with a two-month range calendar (`mode="range"`,
  `numberOfMonths={2}`, `weekStartsOn={1}` — Monday, matching the dashboard's
  ISO weeks).
- The calendar opens **preselected to the period currently shown** (viewing
  October → 1–31 Oct selected), showing the months of that range, so tweaking
  a cycle is a couple of clicks.
- Click a start day, then an end day. A single day (start = end) is allowed.
- **Disabled days:** after today, and before the first day of `earliest`
  (the scope's first month with data). Month navigation is bounded to the
  same span.
- **Apply** commits (disabled until both ends are chosen); **Cancel**,
  Escape or a click outside closes without changing anything.
- While Custom is active the Custom button is highlighted, and the stepper
  shows the range label. Clicking Custom again reopens the picker on the
  current range.
- At phone width the popover shows one month (`numberOfMonths={1}`) and must
  not scroll the page horizontally.

## The period model (`src/lib/explore/period.ts`)

Add granularity `"custom"`. A custom `Period`:

- `from`: start day (inclusive); `toExclusive`: end day + 1 — every window in
  this repo is exclusive-end.
- `anchor` (the URL form): `YYYY-MM-DD..YYYY-MM-DD`, **end inclusive** (it's
  what a human reads in the address bar), e.g. `2026-10-15..2026-11-14`.
- `label`: tightened like `weekLabel` — `3–17 Nov 2026` in one month,
  `15 Oct – 14 Nov 2026` across months, `15 Dec 2025 – 14 Jan 2026` across
  years. (Generalise `weekLabel` rather than duplicate it.)
- `isCurrent`: today falls inside the range → the stepper shows "· to date",
  as for other periods.

**Parsing.** `parsePeriod` accepts the anchor only when the caller opts in
(e.g. an `{ allowCustom: true }` option) — Explore opts in; the OpenRouter /
API Platforms / Cursor models views don't, so a custom anchor pasted into
their URL falls back as any bad value does today. Reject (fall back) when
either date is invalid (use the existing round-trip guard against
`2026-02-30`), when start > end, or when start is after today. An end after
today is **kept, not clamped** (my call): stepping forward from 15 Oct – 14 Nov
lands on 15 Nov – 14 Dec, which goes in the URL; clamping it on reload would
turn it into a different range (different pro-rated seats, and month-stepping
would no longer recognise it as a cycle). It shows "· to date", like the
current Month view. The `earliest` bound is enforced by the picker,
not the parser (`parsePeriod` doesn't know `earliest`); an earlier start just
shows empty days, as stepping back far does today.

**Stepping (‹ ›).** If the range is a whole number N ≥ 1 of calendar months
from its start — i.e. end + 1 day equals start shifted by N months (15 Oct →
15 Nov; 1 Feb → 1 May) — step by N months. Otherwise step by the
range's length in days. Steps are **contiguous** (planning-time refinement):
the next range starts the day after this one ends, the previous one ends the
day before this one starts, and only the far end moves by N months or L days.
When shifting by months, clamp day-of-month to the target month's length (a
cycle starting on the 31st). **Accepted drift (my
call):** a cycle starting on the 29th–31st can drift after a short month
(31 Jan → 28 Feb → 28 Mar), and once it no longer spans whole months it steps
by days instead. Billing cycles that start that late are rare, and re-picking
on the calendar fixes it; tests assert month-stepping round-trips only for
start days 1–28, and pin the clamp itself for 29–31. `canStepBack` /
`canStepForward` keep their current rules (`from > earliest-01`;
`!isCurrent`), which work for contiguous ranges: the forward step stops at
the range containing today, shown "to date", exactly like stepping into the
current month today. (The picker forbids future days; stepping can show a
range whose end is past today, the same as the current Month view.)

**Trend buckets (`enumerateBuckets`).** By range length:

| Length | Bars | Label |
|---|---|---|
| ≤ 62 days | one per day | `15 Oct` |
| ≤ 182 days | one per 7 days from `from`, last one clipped | `Oct 15` (as Quarter) |
| longer | one per calendar month, first and last clipped to the range | `Oct 26` (as All time) |

`shape.ts:bucketKey` needs a `custom` branch; a range lookup over the
buckets (`from ≤ day < toExclusive`) is fine at these sizes.
`trendForPeriod`'s `amortize` is already true for anything that isn't
year/all, so seats & subscriptions dated the 1st are spread across days on
the chart for custom ranges — that is what we want (but see the Vercel change
below, which narrows what gets spread).

## Seats & subscriptions (monthly-level facts)

Seats and subscriptions (`shape.ts:isMonthlyLevelFact`) are stored as one
fact per month, **dated the 1st — with one exception: Vercel's plan and tax
lines** (FOCUS `Purchase` / `Tax` → `subscription`), which
`normalizers/vercel.ts` dates by `ChargePeriodStart`, i.e. the first day of
Vercel's own billing period, which can be any day. (Checked: every other seat
and subscription writer — `seats.ts`, `seat-months.ts`,
`normalizers/cursor.ts`, `recurring.ts` — dates the 1st.) Everything else is
daily (ChatGPT credits and Claude Team's spread facts included — checked).

**Which facts are spread** (decided by the user): only a monthly-level fact
**dated the 1st** is a calendar-month bill to be spread. A monthly-level fact
dated any other day (today, only Vercel's plan and tax) counts **whole, on
its day**, like a daily fact — so a Vercel cycle in a custom range matches
Vercel's invoice for that cycle. Add a predicate for this next to
`isMonthlyLevelFact` (e.g. `isSpreadMonthlyFact` = monthly-level and
`day` ends `-01`) and use it in:

- `trendForPeriod`'s amortize branch — **for every granularity**, not just
  custom. Side effect (accepted): on Day / Week / Month / Quarter charts a
  Vercel plan charge becomes one bar on its charge day instead of a thin band
  across its month. This also fixes a disagreement that exists today: a Week
  containing the charge day already counts the whole charge in its totals
  cards while the chart spread it over the month.
- the custom pro-rating helper below.

`isMonthlyLevelFact` keeps its meaning everywhere else — the projection
(`project.ts` monthly level), `vendorFixedShare`'s stack order, and Trends'
in-progress branch, which leaves monthly-level facts out of both sides.

**Custom ranges:** each spread fact (dated the 1st) **counts in proportion to
the days of its month that fall inside the range** (cost × days-in-range ÷
days-in-month). A whole month therefore counts the posted bill exactly;
15 Oct – 14 Nov counts 17/31 of October's and 14/30 of November's; ranges
laid end to end add up. Every other fact, Vercel's plan and tax included,
counts whole if its day is in the range.

This applies to every panel for custom periods — totals cards, breakdown,
rankings (teams, people, all staff, line items) and Trends — so they agree
with each other and with the chart. Implement it once, as a helper that turns
`(facts, from, toExclusive)` into the period's facts with spread rows
pro-rated (a spread fact is considered when its month overlaps the range),
and use it in `build.ts:buildExploreData` (the `cur` filter) and in
`trends.ts:buildTrends` for both sides of the comparison when the range has
ended (the in-progress branch already drops monthly-level facts). Day / Week /
Month / Quarter / Year / All time keep the current plain `inPeriod` filter —
for whole-month periods the two agree anyway.

## Other panels

- **Projected card:** hidden for custom (`explore-view.tsx:showProjection`
  and `project.ts:projectPeriodEnd` both return nothing for `custom`).
  `projectTrendForPeriod` already returns `[]` for anything but year/all.
- **Trends section** (`trends.ts:buildTrends`): `prior` comes from
  `stepPeriod(period, -1)` — so the previous cycle, by the stepping rule.
  The in-progress branch (range includes today) works unchanged. Notable
  days: count custom as "coarse" when it's at least 28 days long.
- **Trend heading:** `Trend · <label>` (no Day-view special case).
- **Scorecards:** the second card's label is the range label, as for other
  periods.

## Dates & timezones

All period dates are UTC `YYYY-MM-DD` strings. react-day-picker works in local
`Date`s. Convert at the picker boundary only: build a local date from the
Y/M/D parts (`new Date(y, m - 1, d)`) and read it back with
`getFullYear/getMonth/getDate` — never `toISOString()` on a picker date (it
shifts a day for anyone west of UTC, or east after midnight). "Today" for the
disabled-days bound is the same UTC today the rest of Explore uses.

## Dependencies

- DayPicker, **exact version pinned** in `package.json`: `@daypicker/react`
  `10.0.2` (planning-time check, 2026-11-30: v10 is the current major since
  May 2026 with the same API as v9, and `@daypicker/react` is the name its
  README recommends for new projects; `react-day-picker` is the legacy name
  for the same code). Plus its base stylesheet (or `classNames` overrides)
  themed with the dashboard's tokens (`accent`, `surface`, `border`, `muted`)
  in both themes.

## Release

- No database, query or cache changes: the period is applied in the browser
  to the scope already loaded, so `CACHE_VERSION` does not change.
- Changelog entry (`src/lib/changelog.ts`), plain language — covering the
  Custom range and that Vercel's plan charge now shows on the day Vercel
  charged it.
- Tests (vitest, pure): parse/round-trip of the anchor incl. invalid and
  future input, and an end after today kept as given; labels; stepping (month
  cycles round-tripping for start days 1–28, the day-29–31 clamp, plain N-day
  ranges, multi-month ranges, stepping forward past today); bucket thresholds
  and clipping; pro-rating (whole month = exact bill, split cycle, range
  inside one month, a mid-month Vercel subscription fact counted whole on its
  day); `trendForPeriod` puts a mid-month subscription fact on its day on a
  Week chart while a 1st-dated one is still spread;
  `buildExploreData` totals = trend sum for a custom range; Trends prior for a
  cycle. Existing period tests must pass unchanged.
- Visual check of the picker in both themes and at phone width.

## Left to the builder

- Popover markup/positioning (follow `whats-new.tsx`: outside-click and
  Escape close), focus handling when it opens/closes.
- Whether to theme react-day-picker via its stylesheet + CSS variables or via
  `classNames`.
- Exact helper names and where the pro-rating helper lives (`shape.ts` or a
  small new module under `src/lib/explore/`).
