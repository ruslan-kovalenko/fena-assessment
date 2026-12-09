import { clampQuantity, stockCeiling, StockLimit } from "./quantity";

export type DraftLine = StockLimit & {
  productId: string;
  name: string;
  quantity: number;
};

type DraftProduct = StockLimit & {
  id: string;
  name: string;
};

export function addToDraft(lines: DraftLine[], product: DraftProduct, quantity: number): { lines: DraftLine[]; message?: string } {
  if (lines.some((line) => line.productId === product.id)) {
    return { lines, message: "This product is already in the order. Change the quantity on the existing line." };
  }

  const ceiling = stockCeiling(product);
  const nextQuantity = clampQuantity(quantity, ceiling);

  if (ceiling === 0) {
    return { lines, message: "That product is not available. Choose another product." };
  }

  if (ceiling !== undefined && quantity > ceiling) {
    return { lines, message: "That quantity is above the available stock. Lower the quantity or choose another product." };
  }

  return {
    lines: [
      ...lines,
      {
        productId: product.id,
        name: product.name,
        quantity: nextQuantity,
        inStock: product.inStock,
        allowSellingWhenOutOfStock: product.allowSellingWhenOutOfStock,
      },
    ],
    message: undefined,
  };
}
