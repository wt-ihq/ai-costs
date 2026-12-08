// Width estimates for fitting a money figure to its card in pure CSS: the card
// is a size container, and the figure's font-size is the card's inner width
// divided by the figure's width in ems. No measuring in the browser, so the
// server-rendered size is already right and nothing jumps on hydration.

// Measured on the scorecards in the browser (Geist semibold, tabular-nums):
// digits and "$" ≈ 0.62em, "," and "." ≈ 0.21em. Rounded up so an estimate
// errs small rather than overflowing.
const WIDE_EM = 0.64;
const NARROW_EM = 0.25;
const NARROW = new Set([",", ".", "-", "−", " "]);

/** Approximate rendered width of a formatted amount, in ems. */
export function estimateEms(text: string): number {
  let ems = 0;
  for (const ch of text) ems += NARROW.has(ch) ? NARROW_EM : WIDE_EM;
  return ems;
}

// "$0.00" wide: a row of tiny values sizes as if it held this, so it can't
// scale past the cap any sooner than a normal row would.
const FLOOR_EMS = estimateEms("$0.00");

/** The widest of several amounts, in ems: one shared size keeps a row of cards even. */
export function widestEms(texts: string[]): number {
  return Math.max(FLOOR_EMS, ...texts.map(estimateEms));
}
