import { describe, expect, it } from "vitest";
import { estimateEms, widestEms } from "./fit-text";

describe("estimateEms", () => {
  it("counts digits and $ as full-width, separators as narrow", () => {
    // "$177,207": $ + 6 digits wide, one comma narrow.
    expect(estimateEms("$177,207")).toBeCloseTo(7 * 0.64 + 0.25, 5);
    expect(estimateEms("$0.00")).toBeCloseTo(4 * 0.64 + 0.25, 5);
  });

  it("is wider for longer amounts", () => {
    expect(estimateEms("$1,234,567")).toBeGreaterThan(estimateEms("$177,207"));
  });

  it("treats a minus sign as narrow-ish but nonzero", () => {
    expect(estimateEms("-$5.00")).toBeGreaterThan(estimateEms("$5.00"));
  });
});

describe("widestEms", () => {
  it("returns the widest value's estimate", () => {
    expect(widestEms(["$0.00", "$177,207", "$1,830"])).toBe(estimateEms("$177,207"));
  });

  it("never goes below a floor, so a lone short value doesn't blow up", () => {
    expect(widestEms([])).toBeGreaterThan(0);
    expect(widestEms(["$0"])).toBe(widestEms([]));
  });
});
