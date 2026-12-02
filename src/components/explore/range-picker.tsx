"use client";

import { useEffect, useRef, useState } from "react";
import { DayPicker, type DateRange } from "@daypicker/react";
import type { Period } from "@/lib/explore/period";
import { initialSelection, isoToLocalDate, localDateToIso, periodFromPick, pickerDefaultMonth } from "@/lib/explore/picker-dates";
import { cn } from "@/lib/utils";

/** Two months need about this much room (2 × 7 × 36 px days, the gap, padding). */
const TWO_MONTHS_MIN_WIDTH = 560;

interface Draft {
  initial: { from: string; to: string };
  range: DateRange | undefined;
  month: Date;
  months: 1 | 2;
  today: string;
  earliestDay: Date;
}

/**
 * The Custom segment of Explore's period control and its calendar popover.
 * The picker works in local `Date`s; every crossing to the dashboard's UTC
 * "YYYY-MM-DD" days goes through `picker-dates.ts`.
 *
 * The popover is positioned against the nearest positioned ancestor (the
 * period control's row), not the button, so a two-month calendar opens from
 * the row's left edge rather than running off it.
 */
export function RangePicker({ period, earliest, onApply }: { period: Period; earliest: string; onApply: (p: Period) => void }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const open = draft !== null;

  // Close on outside click (same convention as whats-new.tsx). Focus stays
  // where the person clicked.
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setDraft(null);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  const openPicker = () => {
    // UTC today, as everywhere else in Explore — not a picker date.
    const today = new Date().toISOString().slice(0, 10);
    const sel = initialSelection(period, today);
    // Measured on open (the popover never renders on the server): the room
    // the popover is positioned in, which a sidebar can make far narrower
    // than the window.
    // (The root is display: contents and has no box, so ask the button.)
    const room = buttonRef.current?.offsetParent?.clientWidth ?? window.innerWidth;
    const months = room >= TWO_MONTHS_MIN_WIDTH ? 2 : 1;
    setDraft({
      initial: sel,
      range: { from: isoToLocalDate(sel.from), to: isoToLocalDate(sel.to) },
      month: isoToLocalDate(pickerDefaultMonth(sel, months)),
      months,
      today,
      earliestDay: isoToLocalDate(`${earliest}-01`),
    });
  };

  const close = () => {
    setDraft(null);
    buttonRef.current?.focus();
  };

  const apply = () => {
    if (!draft?.range?.from || !draft.range.to) return;
    const picked = { from: localDateToIso(draft.range.from), to: localDateToIso(draft.range.to) };
    const next = periodFromPick(period, draft.initial, picked, new Date());
    if (next !== period) onApply(next);
    close();
  };

  const complete = !!draft?.range?.from && !!draft.range.to;

  return (
    <div ref={rootRef} className="contents" onKeyDown={(e) => open && e.key === "Escape" && close()}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => (open ? setDraft(null) : openPicker())}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={cn(
          "rounded px-2.5 py-1 transition-colors",
          period.granularity === "custom" ? "bg-accent/20 text-accent" : "text-muted hover:text-foreground",
        )}
      >
        Custom
      </button>

      {draft && (
        <div
          role="dialog"
          aria-label="Choose a date range"
          className="range-picker absolute top-full left-0 z-50 mt-1 max-w-full rounded-md border border-border bg-surface p-3 text-foreground shadow-lg"
        >
          <DayPicker
            mode="range"
            resetOnSelect
            autoFocus
            weekStartsOn={1}
            numberOfMonths={draft.months}
            month={draft.month}
            onMonthChange={(month) => setDraft((d) => d && { ...d, month })}
            selected={draft.range}
            onSelect={(range) => setDraft((d) => d && { ...d, range })}
            disabled={[{ before: draft.earliestDay }, { after: isoToLocalDate(draft.today) }]}
            startMonth={draft.earliestDay}
            endMonth={isoToLocalDate(draft.today)}
          />
          <div className="mt-2 flex items-center justify-end gap-2 border-t border-border pt-3 text-xs">
            <button type="button" onClick={close} className="rounded px-3 py-1.5 text-muted transition-colors hover:text-foreground">
              Cancel
            </button>
            <button
              type="button"
              onClick={apply}
              disabled={!complete}
              className={cn(
                "rounded px-3 py-1.5 font-medium transition-colors",
                complete ? "bg-accent text-background hover:bg-accent/90" : "cursor-not-allowed bg-surface-2 text-muted/60",
              )}
            >
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
