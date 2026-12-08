export const apiBase = "http://127.0.0.1:3000";

export type Currency = "GBP" | "EUR";
export type DeliveryCountry = "GB" | "IE";
export type OrderStatus = "awaiting_payment" | "paid" | "expired" | "refunded";
export type PaymentStatus = "unpaid" | "failed" | "paid" | "expired" | "refunded";
export type ConfirmationStatus = "waiting" | "delivered" | "undelivered";
export type ProductCategory = "furniture" | "electronics";

export type OrderLine = {
  productId: string;
  productName: string;
  quantity: number;
  unitPriceMinor: number;
  discountMinor: number;
  taxMinor: number;
  category?: ProductCategory | null;
  lineNetMinor?: number;
};

export type OrderConfirmation = {
  status: ConfirmationStatus;
  attemptCount: number;
  nextAttemptAt: string | null;
  body: string;
};

export type Order = {
  id: string;
  reference: string;
  email: string;
  customerName?: string;
  deliveryCountry?: DeliveryCountry;
  currency: Currency;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  payableMinor: number;
  merchandiseMinor?: number;
  discountMinor?: number;
  taxMinor?: number;
  createdAt: string;
  deadline?: string;
  lines?: OrderLine[];
  confirmation?: OrderConfirmation | null;
};

export type Product = {
  id: string;
  name: string;
  shortDescription: string;
  category: ProductCategory | null;
  inStock: number;
  allowSellingWhenOutOfStock: boolean;
  prices: Partial<Record<Currency, number>>;
};

export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiBase + path, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  const body = await response.json();

  if (!response.ok) {
    throw new ApiError(body.error?.code ?? "REQUEST_FAILED", body.error?.message ?? "The request failed. Try again.");
  }

  return body as T;
}

export function formatDay(iso: string): string {
  return iso.slice(0, 10);
}

export function formatMinor(minor: number, currency: Currency): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(minor / 100);
}
