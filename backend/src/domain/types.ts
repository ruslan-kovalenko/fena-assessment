export type Currency = "GBP" | "EUR";
export type DeliveryCountry = "GB" | "IE";
export type OrderStatus = "awaiting_payment" | "paid" | "expired" | "refunded";
export type PaymentStatus = "unpaid" | "failed" | "paid" | "expired" | "refunded";
export type ConfirmationStatus = "waiting" | "delivered" | "undelivered";
export type PaymentOutcome = "success" | "failure";
export type ProductCategory = "furniture" | "electronics";

export type OrderLine = {
  productId: string;
  productName: string;
  category: ProductCategory | null;
  quantity: number;
  unitPriceMinor: number;
  lineNetMinor: number;
  discountMinor: number;
  taxMinor: number;
};

export type OrderConfirmation = {
  status: ConfirmationStatus;
  attemptCount: number;
  nextAttemptAt: string | null;
  body: string;
};

export type PaymentAttempt = {
  outcome: PaymentOutcome;
  attemptedAt: string;
};

export type Order = {
  id: string;
  reference: string;
  email: string;
  customerName: string;
  deliveryCountry: DeliveryCountry;
  currency: Currency;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  couponCode: string | null;
  couponCategory: ProductCategory | null;
  couponPercentage: number | null;
  merchandiseMinor: number;
  discountMinor: number;
  taxMinor: number;
  payableMinor: number;
  createdAt: string;
  deadline: string;
  paidAt: string | null;
  expiredAt: string | null;
  refundedAt: string | null;
  vatRatePercent: number;
  lines: OrderLine[];
  paymentAttempts: PaymentAttempt[];
  confirmation: OrderConfirmation | null;
};

export function asCurrency(value: string): Currency {
  if (value === "GBP" || value === "EUR") return value;
  throw new Error(`Unexpected currency: ${value}`);
}

export function asDeliveryCountry(value: string): DeliveryCountry {
  if (value === "GB" || value === "IE") return value;
  throw new Error(`Unexpected delivery country: ${value}`);
}

export function asOrderStatus(value: string): OrderStatus {
  if (value === "awaiting_payment" || value === "paid" || value === "expired" || value === "refunded") return value;
  throw new Error(`Unexpected order status: ${value}`);
}

export function asPaymentStatus(value: string): PaymentStatus {
  if (value === "unpaid" || value === "failed" || value === "paid" || value === "expired" || value === "refunded") return value;
  throw new Error(`Unexpected payment status: ${value}`);
}

export function asConfirmationStatus(value: string): ConfirmationStatus {
  if (value === "waiting" || value === "delivered" || value === "undelivered") return value;
  throw new Error(`Unexpected confirmation status: ${value}`);
}

export function asPaymentOutcome(value: string): PaymentOutcome {
  if (value === "success" || value === "failure") return value;
  throw new Error(`Unexpected payment outcome: ${value}`);
}

export function asProductCategory(value: string | null): ProductCategory | null {
  if (value === null) return null;

  if (value === "furniture" || value === "electronics") return value;

  throw new Error(`Unexpected product category: ${value}`);
}
