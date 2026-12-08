export type DraftLine = { productId: string; quantity: number };

export type DomainError = { code: string; message: string };

export type CustomerLocation = {
  deliveryCountry?: string;
  delivery_country?: string;
};

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function validateDraft(lines: DraftLine[]): DomainError | null {
  if (lines.length === 0) {
    return { code: "EMPTY_ORDER", message: "Add at least one product before placing the order." };
  }

  const seen = new Set<string>();

  for (const line of lines) {
    const error = invalidLine(line, seen);

    if (error) return error;

    seen.add(line.productId);
  }

  return null;
}

function invalidLine(line: DraftLine, seen: Set<string>): DomainError | null {
  if (!Number.isInteger(line.quantity) || line.quantity < 1) {
    return { code: "INVALID_QUANTITY", message: "Enter a whole number of at least 1 for every product." };
  }

  if (seen.has(line.productId)) {
    return { code: "DUPLICATE_PRODUCT", message: "Each product can appear once. Change the quantity on the existing line." };
  }

  return null;
}

export function validateCustomer(customer: CustomerLocation | undefined): DomainError | null {
  if (!customer) {
    return { code: "CUSTOMER_NOT_FOUND", message: "No customer uses that email. Check the address and try again." };
  }

  const deliveryCountry = customer.deliveryCountry ?? customer.delivery_country;

  if (deliveryCountry !== "GB" && deliveryCountry !== "IE") {
    return {
      code: "COUNTRY_NOT_SUPPORTED",
      message: "Orders are available for the United Kingdom and Ireland. This customer is outside those countries.",
    };
  }

  return null;
}

export type StockCheck = {
  quantity: number;
  inStock: number;
  allowSellingWhenOutOfStock: boolean;
};

export function validateStock(input: StockCheck): DomainError | null {
  if (input.quantity > input.inStock && !input.allowSellingWhenOutOfStock) {
    return {
      code: "INSUFFICIENT_STOCK",
      message: "That quantity is above the available stock. Lower the quantity or choose another product.",
    };
  }

  return null;
}
