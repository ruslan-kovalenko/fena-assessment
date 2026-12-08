import { formatMinor, Order } from "../api/client";

export function OrderList({ orders, onOpen }: { orders: Order[]; onOpen: (id: string) => void }) {
  return (
    <section>
      <h1>Orders</h1>
      {orders.length === 0 ? <p>There are no orders yet. Browse products to place one.</p> : null}
      <ul>
        {orders.map((order) => (
          <li key={order.id}>
            <button className="primary" type="button" onClick={() => onOpen(order.id)}>
              Open {order.reference}
            </button>
            <span>
              {order.email} {order.createdAt} {order.orderStatus} {order.paymentStatus} {formatMinor(order.payableMinor, order.currency)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
