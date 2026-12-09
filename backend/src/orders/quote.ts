import { Coupon, evaluateCoupon, findCoupon } from "../domain/coupon";
import { lineNetMinor, OrderTotals, priceLine, sumPayable, vatRatePercent } from "../domain/money";
import { DraftLine, validateStock } from "../domain/place-order";
import { asCurrency, asDeliveryCountry, Currency, OrderLine, ProductCategory } from "../domain/types";
import { fail } from "../http/http-error";
import { StoredCustomer, StoredProduct } from "../catalog/catalog.repository";

type UnpricedLine = Omit<OrderLine, "lineNetMinor" | "discountMinor" | "taxMinor">;

export type BuiltOrder = {
  customerId: string;
  customerName: string;
  email: string;
  deliveryCountry: ReturnType<typeof asDeliveryCountry>;
  currency: Currency;
  coupon: Coupon | null;
  lines: OrderLine[];
  totals: OrderTotals;
  vatRatePercent: number;
};

export function quoteOrder(input: {
  customer: StoredCustomer;
  coupons: Coupon[];
  products: StoredProduct[];
  lines: DraftLine[];
  couponCode?: string;
}): BuiltOrder {
  const deliveryCountry = asDeliveryCountry(input.customer.deliveryCountry);
  const currency = asCurrency(input.customer.orderCurrency);
  const priced = priceRequested(input.products, currency, input.lines);
  const applied = applyCoupon(input.coupons, input.couponCode, priced);
  const rate = vatRatePercent(deliveryCountry);
  const lines = quoteLines(priced, applied.percentageFor, rate);

  return {
    customerId: input.customer.id,
    customerName: input.customer.name,
    email: input.customer.email,
    deliveryCountry,
    currency,
    coupon: applied.coupon,
    lines,
    totals: sumPayable(lines),
    vatRatePercent: rate,
  };
}

export function presentQuote(built: BuiltOrder) {
  return {
    currency: built.currency,
    deliveryCountry: built.deliveryCountry,
    vatRatePercent: built.vatRatePercent,
    couponCode: built.coupon?.code ?? null,
    lines: built.lines,
    ...built.totals,
  };
}

function priceRequested(products: StoredProduct[], currency: Currency, lines: DraftLine[]): UnpricedLine[] {
  const byId = new Map(products.map((product) => [product.id, product]));
  const priced: UnpricedLine[] = [];

  for (const line of lines) {
    priced.push(priceOne(byId.get(line.productId), currency, line));
  }

  return priced;
}

function priceOne(product: StoredProduct | undefined, currency: Currency, line: DraftLine): UnpricedLine {
  if (!product) {
    fail(400, "PRICE_MISSING", "A chosen product is not available. Return to the catalog and choose another.");
  }

  const stockError = validateStock({
    quantity: line.quantity,
    inStock: product.inStock,
    allowSellingWhenOutOfStock: product.allowSellingWhenOutOfStock,
  });

  if (stockError) fail(400, stockError.code, stockError.message);

  const unitPriceMinor = product.prices[currency];

  if (unitPriceMinor === undefined) {
    fail(400, "PRICE_MISSING", "That product has no price in this customer's currency. Remove it and choose another product.");
  }

  return {
    productId: product.id,
    productName: product.name,
    category: product.category as ProductCategory | null,
    quantity: line.quantity,
    unitPriceMinor,
  };
}

function applyCoupon(coupons: Coupon[], couponCode: string | undefined, priced: UnpricedLine[]) {
  if (!couponCode || !couponCode.trim()) {
    return { coupon: null as Coupon | null, percentageFor: (_line: UnpricedLine) => 0 };
  }

  const found = findCoupon(coupons, couponCode);

  if (!found) {
    fail(400, "COUPON_NOT_FOUND", "That discount code is not on this customer. Check the code and try again.");
  }

  const decision = evaluateCoupon(found, priced);

  if (!decision.ok) fail(400, decision.code, decision.message);

  return { coupon: found, percentageFor: (line: UnpricedLine) => decision.percentageFor(line) };
}

function quoteLines(priced: UnpricedLine[], percentageFor: (line: UnpricedLine) => number, rate: number): OrderLine[] {
  return priced.map((line) => {
    const net = lineNetMinor(line.unitPriceMinor, line.quantity);
    return { ...line, ...priceLine(net, percentageFor(line), rate) };
  });
}
