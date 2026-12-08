import { formatDay, formatMinor, Order } from "../api/client";
import { StatusBadge } from "./StatusBadge";

export function OrderRow({ order, onOpen }: { order: Order; onOpen: (id: string) => void }) {
  return (
    <tr>
      <td>
        <button className="primary" type="button" onClick={() => onOpen(order.id)}>
          Open {order.reference}
        </button>
      </td>
      <td>{order.email}</td>
      <td>{formatDay(order.createdAt)}</td>
      <td>
        <StatusBadge status={order.orderStatus} />
      </td>
      <td>
        <StatusBadge status={order.paymentStatus} />
      </td>
      <td>{formatMinor(order.payableMinor, order.currency)}</td>
    </tr>
  );
}
