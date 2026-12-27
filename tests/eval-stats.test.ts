import { describe, expect, it } from "vitest";
import { wilsonInterval } from "../evals/stats";

describe("wilsonInterval", () => {
  it("matches hand-computed values", () => {
    const [lo, hi] = wilsonInterval(48, 52);
    expect(lo).toBeCloseTo(0.818, 3);
    expect(hi).toBeCloseTo(0.97, 3);
  });

  it("keeps a real margin at 100% and stays inside [0, 1]", () => {
    const [lo, hi] = wilsonInterval(35, 35);
    expect(lo).toBeCloseTo(0.901, 3);
    expect(hi).toBeCloseTo(1, 10);
    expect(wilsonInterval(0, 10)[0]).toBeCloseTo(0, 10);
  });

  it("narrows as the sample grows and claims nothing with no data", () => {
    const width = ([lo, hi]: [number, number]) => hi - lo;
    expect(width(wilsonInterval(90, 100))).toBeLessThan(width(wilsonInterval(9, 10)));
    expect(wilsonInterval(0, 0)).toEqual([0, 1]);
  });
});
