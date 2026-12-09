import { Currency, DeliveryCountry, ProductCategory } from "../src/domain/types";

export type SeedCoupon = {
  code: string;
  expired: boolean;
  discountPercentage: number;
  category: ProductCategory | null;
};

export type SeedCustomer = {
  id: string;
  name: string;
  email: string;
  deliveryCountry: DeliveryCountry;
  orderCurrency: Currency;
  completedOrdersCount: number;
  abandonedOrdersCount: number;
  coupons: SeedCoupon[];
};

export type SeedProduct = {
  id: string;
  name: string;
  shortDescription: string;
  inStock: number;
  allowSellingWhenOutOfStock: boolean;
  category: ProductCategory | null;
  prices: Partial<Record<Currency, number>>;
};

// Paste the assessment's provided customers here. Do not invent customer records.
export const customers: SeedCustomer[] = [
  {
    id: "cust-1",
    name: "Ada Lovelace",
    email: "ada@example.com",
    deliveryCountry: "GB",
    orderCurrency: "GBP",
    completedOrdersCount: 0,
    abandonedOrdersCount: 0,
    coupons: [
      {
        code: "TECH10",
        expired: false,
        discountPercentage: 10,
        category: "electronics",
      },
      {
        code: "OLD20",
        expired: true,
        discountPercentage: 20,
        category: null,
      },
    ],
  },
  {
    id: "cust-2",
    name: "Liam OConnor",
    email: "liam@example.ie",
    deliveryCountry: "IE",
    orderCurrency: "EUR",
    completedOrdersCount: 2,
    abandonedOrdersCount: 1,
    coupons: [
      {
        code: "WELCOME15",
        expired: false,
        discountPercentage: 15,
        category: null,
      },
    ],
  },
];

export const products: SeedProduct[] = [
  {
    id: "oak-dining-chair",
    name: "Oak dining chair",
    shortDescription: "Solid oak chair with a curved back, sold individually.",
    inStock: 8,
    allowSellingWhenOutOfStock: false,
    category: "furniture",
    prices: { GBP: 8900, EUR: 10400 },
  },
  {
    id: "linen-sofa",
    name: "Linen two-seat sofa",
    shortDescription: "Compact sofa in oatmeal linen with removable covers.",
    inStock: 3,
    allowSellingWhenOutOfStock: false,
    category: "furniture",
    prices: { GBP: 64900, EUR: 75900 },
  },
  {
    id: "walnut-bedside-table",
    name: "Walnut bedside table",
    shortDescription: "One-drawer walnut table with a felt-lined top.",
    inStock: 12,
    allowSellingWhenOutOfStock: false,
    category: "furniture",
    prices: { GBP: 12900, EUR: 14900 },
  },
  {
    id: "wool-throw",
    name: "Wool throw blanket",
    shortDescription: "Charcoal lambswool throw for a sofa or bed.",
    inStock: 0,
    allowSellingWhenOutOfStock: false,
    category: "furniture",
    prices: { GBP: 3500, EUR: 4100 },
  },
  {
    id: "pine-bookshelf",
    name: "Pine bookshelf",
    shortDescription: "Five-shelf pine bookcase, 180 cm tall.",
    inStock: 6,
    allowSellingWhenOutOfStock: false,
    category: "furniture",
    prices: { GBP: 9900, EUR: 11500 },
  },
  {
    id: "wireless-headphones",
    name: "Wireless headphones",
    shortDescription: "Over-ear headphones with a 30-hour battery.",
    inStock: 15,
    allowSellingWhenOutOfStock: false,
    category: "electronics",
    prices: { GBP: 7999, EUR: 9299 },
  },
  {
    id: "desk-monitor",
    name: "27-inch monitor",
    shortDescription: "1080p IPS monitor with height adjustment.",
    inStock: 4,
    allowSellingWhenOutOfStock: false,
    category: "electronics",
    prices: { GBP: 21900, EUR: 25500 },
  },
  {
    id: "mechanical-keyboard",
    name: "Mechanical keyboard",
    shortDescription: "Compact keyboard with hot-swap switches.",
    inStock: 0,
    allowSellingWhenOutOfStock: true,
    category: "electronics",
    prices: { GBP: 6499, EUR: 7599 },
  },
  {
    id: "usb-c-charger",
    name: "USB-C charger",
    shortDescription: "65 W charger with a two-metre cable.",
    inStock: 40,
    allowSellingWhenOutOfStock: false,
    category: "electronics",
    prices: { GBP: 1999, EUR: 2299 },
  },
  {
    id: "bluetooth-speaker",
    name: "Compact Bluetooth speaker",
    shortDescription: "Pocket speaker rated for indoor and outdoor use.",
    inStock: 2,
    allowSellingWhenOutOfStock: false,
    category: "electronics",
    prices: { GBP: 4599, EUR: 5399 },
  },
];
