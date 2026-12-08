export const apiBase = "http://127.0.0.1:3000";

export type Order = {
  id: string;
  reference: string;
  email: string;
  customerName?: string;
  deliveryCountry?: string;
  currency: string;
  orderStatus: string;
  paymentStatus: string;
  payableMinor: number;
  merchandiseMinor?: number;
  discountMinor?: number;
  taxMinor?: number;
  createdAt: string;
  deadline?: string;
  lines?: {
    productId: string;
    productName: string;
    quantity: number;
    unitPriceMinor: number;
    discountMinor: number;
    taxMinor: number;
  }[];
  confirmation?: { status: string; attemptCount: number; nextAttemptAt: string | null; body: string } | null;
};

export type Product = {
  id: string;
  name: string;
  shortDescription: string;
  category: string | null;
  inStock: number;
  allowSellingWhenOutOfStock: boolean;
  prices: Record<string, number>;
};

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiBase + path, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.error?.message ?? "The request failed. Try again.");
  }
  return body as T;
}

export function formatMinor(minor: number, currency: string): string {
  return new Intl.NumberFormat("en-GB", { style: "currency", currency }).format(minor / 100);
}
