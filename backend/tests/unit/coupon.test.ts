import { evaluateCoupon, findCoupon } from "../../src/domain/coupon";
import { priceLine, sumPayable } from "../../src/domain/money";

describe("coupons", () => {
  const electronics = { code: "ELEC10", expired: false, discountPercentage: 10, category: "electronics" as const };
  const globalCode = { code: "ALL10", expired: false, discountPercentage: 10, category: null };

  it("discounts only the matching category and treats null as every line", () => {
    const lines = [{ category: "electronics" as const }, { category: "furniture" as const }, { category: null }];
    const category = evaluateCoupon(electronics, lines);
    expect(category.ok).toBe(true);
    if (!category.ok) return;
    expect(category.percentageFor(lines[0])).toBe(10);
    expect(category.percentageFor(lines[1])).toBe(0);
    expect(category.percentageFor(lines[2])).toBe(0);
    const everyone = evaluateCoupon(globalCode, lines);
    expect(everyone.ok).toBe(true);
    if (!everyone.ok) return;
    expect(lines.every((line) => everyone.percentageFor(line) === 10)).toBe(true);
  });

  it("rejects expired, unknown, ineligible, and out-of-range codes", () => {
    expect(findCoupon([electronics], " ELEC10 ")?.code).toBe("ELEC10");
    expect(findCoupon([electronics], "elec10")).toBeUndefined();
    expect(evaluateCoupon({ ...electronics, expired: true }, [{ category: "electronics" }]).ok).toBe(false);
    expect(evaluateCoupon({ ...electronics, discountPercentage: 101 }, [{ category: "electronics" }]).ok).toBe(false);
    expect(evaluateCoupon(electronics, [{ category: "furniture" }]).ok).toBe(false);
  });

  it("applies 10 percent before GB tax", () => {
    expect(priceLine(2000, 10, 20)).toMatchObject({ discountMinor: 200, taxMinor: 360 });
    const totals = sumPayable([priceLine(2000, 10, 20)]);
    expect(totals.payableMinor).toBe(2160);
    expect(priceLine(5, 10, 20).discountMinor).toBe(1);
  });
});
