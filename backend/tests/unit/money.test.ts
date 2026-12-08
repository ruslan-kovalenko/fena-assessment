import { percentOfMinor, priceLine, roundHalfAwayFromZero, sumPayable, vatRatePercent } from "../../src/domain/money";

describe("money", () => {
  it("rounds half away from zero with integer division", () => {
    expect(roundHalfAwayFromZero(50, 100)).toBe(1);
    expect(roundHalfAwayFromZero(49, 100)).toBe(0);
    expect(percentOfMinor(5, 10)).toBe(1);
  });

  it("charges 20 percent in GB and 23 percent in IE", () => {
    expect(vatRatePercent("GB")).toBe(20);
    expect(vatRatePercent("IE")).toBe(23);
    const gb = priceLine(2000, 0, 20);
    expect(gb.taxMinor).toBe(400);
    const ieHalf = priceLine(50, 0, 23);
    expect(ieHalf.taxMinor).toBe(12);
  });

  it("sums payable as merchandise minus discount plus tax", () => {
    const totals = sumPayable([
      { lineNetMinor: 2000, discountMinor: 0, taxMinor: 400 },
      { lineNetMinor: 500, discountMinor: 0, taxMinor: 100 },
    ]);
    expect(totals).toEqual({ merchandiseMinor: 2500, discountMinor: 0, taxMinor: 500, payableMinor: 3000 });
  });
});
