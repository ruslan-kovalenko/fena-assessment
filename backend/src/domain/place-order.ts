export type DraftLine = { productId: string; quantity: number };

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateDraft(lines: DraftLine[]): { code: string; message: string } | null {
  if (lines.length === 0) {
    return { code: "EMPTY_ORDER", message: "Add at least one product before placing the order." };
  }
  const seen = new Set<string>();
  for (const line of lines) {
    if (!Number.isInteger(line.quantity) || line.quantity < 1) {
      return { code: "INVALID_QUANTITY", message: "Enter a whole number of at least 1 for every product." };
    }
    if (seen.has(line.productId)) {
      return { code: "DUPLICATE_PRODUCT", message: "Each product can appear once. Change the quantity on the existing line." };
    }
    seen.add(line.productId);
  }
  return null;
}

export function validateCustomer(
  customer: { deliveryCountry?: string; delivery_country?: string } | undefined,
): { code: string; message: string } | null {
  if (!customer) {
    return { code: "CUSTOMER_NOT_FOUND", message: "No customer uses that email. Check the address and try again." };
  }
  const deliveryCountry = customer.deliveryCountry ?? customer.delivery_country;
  if (deliveryCountry !== "GB" && deliveryCountry !== "IE") {
    return { code: "COUNTRY_NOT_SUPPORTED", message: "Orders are available for the United Kingdom and Ireland. This customer is outside those countries." };
  }
  return null;
}

export function validateStock(input: {
  quantity: number;
  inStock: number;
  allowSellingWhenOutOfStock: boolean;
}): { code: string; message: string } | null {
  if (input.quantity > input.inStock && !input.allowSellingWhenOutOfStock) {
    return { code: "INSUFFICIENT_STOCK", message: "That quantity is above the available stock. Lower the quantity or choose another product." };
  }
  return null;
}
