import { DeliveryCountry } from "./types";

export function roundHalfAwayFromZero(numerator: number, divisor: number): number {
  if (!Number.isInteger(numerator) || numerator < 0 || !Number.isInteger(divisor) || divisor <= 0) {
    throw new Error("Money rounding expects a non-negative integer numerator and a positive integer divisor");
  }

  return Math.floor((numerator + Math.floor(divisor / 2)) / divisor);
}

export function lineNetMinor(unitPriceMinor: number, quantity: number): number {
  return unitPriceMinor * quantity;
}

export function percentOfMinor(amountMinor: number, percentage: number): number {
  return roundHalfAwayFromZero(amountMinor * percentage, 100);
}

export function vatRatePercent(deliveryCountry: DeliveryCountry): number {
  if (deliveryCountry === "GB") return 20;

  if (deliveryCountry === "IE") return 23;

  throw new Error("Unsupported delivery country");
}

export type PricedLine = {
  lineNetMinor: number;
  discountMinor: number;
  taxMinor: number;
};

export function priceLine(lineNet: number, discountPercentage: number, rate: number): PricedLine {
  const discountMinor = percentOfMinor(lineNet, discountPercentage);
  const taxMinor = percentOfMinor(lineNet - discountMinor, rate);
  return { lineNetMinor: lineNet, discountMinor, taxMinor };
}

export type OrderTotals = {
  merchandiseMinor: number;
  discountMinor: number;
  taxMinor: number;
  payableMinor: number;
};

export function sumPayable(lines: PricedLine[]): OrderTotals {
  const merchandiseMinor = lines.reduce((sum, line) => sum + line.lineNetMinor, 0);
  const discountMinor = lines.reduce((sum, line) => sum + line.discountMinor, 0);
  const taxMinor = lines.reduce((sum, line) => sum + line.taxMinor, 0);
  return {
    merchandiseMinor,
    discountMinor,
    taxMinor,
    payableMinor: merchandiseMinor - discountMinor + taxMinor,
  };
}
