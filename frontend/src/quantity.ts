export type StockLimit = {
  inStock: number;
  allowSellingWhenOutOfStock: boolean;
};

export function stockCeiling(item: StockLimit): number | undefined {
  if (item.inStock <= 0) return 0;

  if (item.allowSellingWhenOutOfStock) return undefined;

  return item.inStock;
}

export function clampQuantity(value: number, ceiling?: number): number {
  if (ceiling === 0) return 0;

  const whole = Number.isFinite(value) ? Math.trunc(value) : 1;
  const atLeastOne = whole >= 1 ? whole : 1;

  if (ceiling === undefined) return atLeastOne;

  return Math.min(atLeastOne, ceiling);
}
