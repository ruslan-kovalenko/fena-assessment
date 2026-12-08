export type DraftLine = { productId: string; name: string; quantity: number };

export function addToDraft(lines: DraftLine[], product: { id: string; name: string }, quantity: number): { lines: DraftLine[]; message?: string } {
  if (lines.some((line) => line.productId === product.id)) {
    return { lines, message: "This product is already in the order. Change the quantity on the existing line." };
  }
  return { lines: [...lines, { productId: product.id, name: product.name, quantity }], message: undefined };
}
