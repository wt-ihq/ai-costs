"use client";

import type { CSSProperties } from "react";
import { motion, useReducedMotion } from "motion/react";
import type { Scorecard } from "@/lib/explore/types";
import type { PeriodProjection } from "@/lib/explore/project";
import { widestEms } from "@/lib/explore/fit-text";
import { formatUsd, cn } from "@/lib/utils";

// Text sizes itself to the card, so seven cards on a narrow screen still fit.
// Each card frame is a size container; its padding and text use `cqi` (1% of
// the card's width), which resolves against the nearest *ancestor* container,
// so the padding sits on an inner body rather than on the frame itself.
// --pad: 20px on a roomy card, down to 12px on a cramped one.
// --inner: the body's content width, what the text has to fit in.
const FRAME =
  "@container rounded-xl border [--pad:clamp(0.75rem,10cqi,1.25rem)] [--inner:calc(100cqi_-_2_*_var(--pad))]";
const BODY = "p-(--pad)";
// 12px, shrinking to 10px: 7.5em is about "SUBSCRIPTION", the longest one-word label.
const LABEL =
  "uppercase tracking-wide leading-[1.333] text-[length:clamp(0.625rem,calc(var(--inner)_/_7.5),0.75rem)]";
// 24px, shrinking to 12px: every card shares --fit-ems (the widest value in
// the row, set on the grid), so the row stays one size.
const VALUE =
  "mt-2 whitespace-nowrap font-semibold tabular-nums leading-[1.333] text-[length:clamp(0.75rem,calc(var(--inner)_/_var(--fit-ems)),1.5rem)]";

function Card({ label, value, delay, hero }: { label: string; value: string; delay: number; hero?: boolean }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, delay }}
      className={cn(FRAME, hero ? "border-accent/40 bg-accent/5" : "border-border bg-surface")}
    >
      <div className={BODY}>
        <div className={cn(LABEL, hero ? "text-accent" : "text-muted")}>{label}</div>
        <div className={VALUE}>{value}</div>
      </div>
    </motion.div>
  );
}

function ProjectedCard({ p, delay }: { p: PeriodProjection; delay: number }) {
  const reduce = useReducedMotion();
  const delta =
    p.deltaPct === null
      ? "no earlier data to compare"
      : `${p.deltaPct >= 0 ? "+" : ""}${p.deltaPct.toFixed(0)}% vs ${p.compareLabel}`;
  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, delay }}
      // Dashed border: a projection must never read as an actual.
      className={cn(FRAME, "border-dashed border-border bg-surface")}
      title={p.basis === "previous-month" ? "Early-month estimate — based on last month's daily rate" : "Based on each source's recent daily pace and direction (seats & subscriptions counted exactly)"}
    >
      <div className={BODY}>
        <div className={cn(LABEL, "text-muted")}>Projected · {p.label}</div>
        <div className={VALUE}>{formatUsd(p.projectedUsd)}</div>
        <div className="mt-1 text-xs text-muted">{delta}</div>
        {p.lowUsd !== p.highUsd && (
          <div className="mt-0.5 text-xs tabular-nums text-muted/80">
            {formatUsd(p.lowUsd)} – {formatUsd(p.highUsd)}
          </div>
        )}
      </div>
    </motion.div>
  );
}

const ALL_TIME_LABEL = "All time";

// Tailwind needs literal class names — no interpolated `lg:grid-cols-${n}`.
const COLUMN_CLASS: Record<number, string> = {
  5: "lg:grid-cols-5",
  6: "lg:grid-cols-6",
  7: "lg:grid-cols-7",
};

export function Scorecards({
  totalToDate,
  sc,
  periodLabel,
  projection,
}: {
  totalToDate: number;
  sc: Scorecard;
  periodLabel: string;
  projection?: PeriodProjection | null;
}) {
  // On the All time period the second card would repeat the hero card verbatim
  // (same label, same total), so it collapses to one.
  const showPeriodCard = periodLabel !== ALL_TIME_LABEL;
  const columns = 5 + (showPeriodCard ? 1 : 0) + (projection ? 1 : 0);
  const shown = [totalToDate, sc.seat, sc.subscription, sc.overage, sc.metered];
  if (showPeriodCard) shown.push(sc.total);
  if (projection) shown.push(projection.projectedUsd);
  const fit = { "--fit-ems": widestEms(shown.map(formatUsd)) } as CSSProperties;

  return (
    <div className={cn("grid grid-cols-2 gap-4", COLUMN_CLASS[columns])} style={fit}>
      <Card label={ALL_TIME_LABEL} value={formatUsd(totalToDate)} delay={0} hero />
      {showPeriodCard && <Card label={periodLabel} value={formatUsd(sc.total)} delay={0.04} />}
      {projection && <ProjectedCard p={projection} delay={0.06} />}
      <Card label="Seat" value={formatUsd(sc.seat)} delay={0.08} />
      <Card label="Subscription" value={formatUsd(sc.subscription)} delay={0.12} />
      <Card label="Overage" value={formatUsd(sc.overage)} delay={0.16} />
      <Card label="API" value={formatUsd(sc.metered)} delay={0.2} />
    </div>
  );
}
