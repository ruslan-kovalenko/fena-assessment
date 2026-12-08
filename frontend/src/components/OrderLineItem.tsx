import { OrderLine } from "../api/client";

export function OrderLineItem({ line }: { line: OrderLine }) {
  return (
    <li>
      {line.productName} × {line.quantity}
    </li>
  );
}
