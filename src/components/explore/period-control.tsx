"use client";

import { currentPeriod, allTimePeriod, stepPeriod, canStepBack, canStepForward, type Period, type Granularity } from "@/lib/explore/period";
import { cn } from "@/lib/utils";
import { RangePicker } from "./range-picker";

const GRANS: { g: Exclude<Granularity, "custom">; label: string }[] = [
  { g: "day", label: "Day" },
  { g: "week", label: "Week" },
  { g: "month", label: "Month" },
  { g: "quarter", label: "Quarter" },
  { g: "year", label: "Year" },
  { g: "all", label: "All time" },
];

/**
 * Granularity segmented control + period stepper. Updates client state instantly (no navigation).
 * `allowCustom` adds the Custom range calendar — Explore only; the other views
 * that share this control don't parse a custom period.
 */
export function PeriodControl({
  period,
  earliest,
  onChange,
  allowCustom = false,
}: {
  period: Period;
  earliest: string;
  onChange: (p: Period) => void;
  allowCustom?: boolean;
}) {
  const now = new Date();
  const back = canStepBack(period, earliest);
  const fwd = canStepForward(period);

  return (
    // relative: the Custom calendar opens from this row's left edge.
    <div className="relative flex flex-wrap items-center gap-2">
      {/* Wraps inside its border on a phone rather than pushing the page sideways. */}
      <div className="inline-flex max-w-full flex-wrap rounded-md border border-border bg-surface-2 p-0.5 text-xs">
        {GRANS.map(({ g, label }) => (
          <button
            key={g}
            type="button"
            onClick={() => onChange(g === "all" ? allTimePeriod(earliest, now) : currentPeriod(g, now))}
            className={cn("rounded px-2.5 py-1 transition-colors", period.granularity === g ? "bg-accent/20 text-accent" : "text-muted hover:text-foreground")}
          >
            {label}
          </button>
        ))}
        {allowCustom && <RangePicker period={period} earliest={earliest} onApply={onChange} />}
      </div>
      {/* All time has no stepper — and the segmented control already says "All time". */}
      {period.granularity !== "all" && (
        <div className="inline-flex items-center gap-1 rounded-md border border-border bg-surface-2 px-1 py-0.5 text-sm">
          <button
            type="button"
            disabled={!back}
            aria-label="Previous period"
            onClick={() => onChange(stepPeriod(period, -1, now))}
            className={cn("rounded px-1.5 py-0.5 transition-colors", back ? "hover:text-accent" : "cursor-not-allowed text-muted/40")}
          >
            ‹
          </button>
          <span className="min-w-[10.5rem] text-center tabular-nums">
            {period.label}
            {period.isCurrent && <span className="ml-1 text-xs text-muted">· to date</span>}
          </span>
          <button
            type="button"
            disabled={!fwd}
            aria-label="Next period"
            onClick={() => onChange(stepPeriod(period, 1, now))}
            className={cn("rounded px-1.5 py-0.5 transition-colors", fwd ? "hover:text-accent" : "cursor-not-allowed text-muted/40")}
          >
            ›
          </button>
        </div>
      )}
    </div>
  );
}
