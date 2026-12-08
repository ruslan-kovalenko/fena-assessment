export type SeedCustomer = {
  id: string;
  name: string;
  email: string;
  deliveryCountry: "GB" | "IE";
  orderCurrency: "GBP" | "EUR";
  completedOrdersCount: number;
  abandonedOrdersCount: number;
  coupons: {
    code: string;
    expired: boolean;
    discountPercentage: number;
    category: "furniture" | "electronics" | null;
  }[];
};

export type SeedProduct = {
  id: string;
  name: string;
  shortDescription: string;
  inStock: number;
  allowSellingWhenOutOfStock: boolean;
  category: "furniture" | "electronics" | null;
  prices: { GBP?: number; EUR?: number };
};

// Paste the assessment's provided customers and products here. Do not invent records.
export const customers: SeedCustomer[] = [];
export const products: SeedProduct[] = [];
