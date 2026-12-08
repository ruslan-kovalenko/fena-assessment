export type CheckoutField = "email" | "coupon" | "quantity" | "form";

export type CheckoutErrors = Partial<Record<CheckoutField, string>>;

export function checkoutErrorField(code: string): CheckoutField {
  if (code === "CUSTOMER_NOT_FOUND" || code === "COUNTRY_NOT_SUPPORTED") return "email";

  if (code.startsWith("COUPON_")) return "coupon";

  if (
    code === "EMPTY_ORDER" ||
    code === "INVALID_QUANTITY" ||
    code === "INSUFFICIENT_STOCK" ||
    code === "DUPLICATE_PRODUCT" ||
    code === "PRICE_MISSING"
  ) {
    return "quantity";
  }

  return "form";
}
