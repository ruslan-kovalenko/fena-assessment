import { Order } from "../domain/types";

export function confirmationBody(order: Order): string {
  const lines = order.lines
    .map(
      (line) =>
        `${line.productName} x${line.quantity} at ${line.unitPriceMinor} ${order.currency}; discount ${line.discountMinor}; tax ${line.taxMinor}`,
    )
    .join("\n");

  return [
    `Order ${order.reference}`,
    order.customerName,
    order.email,
    order.deliveryCountry,
    order.currency,
    lines,
    `Discount ${order.discountMinor}`,
    `Tax ${order.taxMinor}`,
    `Total ${order.payableMinor}`,
  ].join("\n");
}
