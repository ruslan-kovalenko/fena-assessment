import { Order } from "../api/client";
import { OrderRow } from "../components/OrderRow";

export function OrderList({ orders, onOpen }: { orders: Order[]; onOpen: (id: string) => void }) {
  return (
    <section>
      <h1>Orders</h1>
      {orders.length === 0 ? <p>There are no orders yet. Browse products to place one.</p> : null}
      {orders.length > 0 ? (
        <div className="table-wrap">
          <table className="orders">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Email</th>
                <th>Placed</th>
                <th>Order status</th>
                <th>Payment status</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>

              {orders.map((order) => (
                <OrderRow key={order.id} order={order} onOpen={onOpen} />
              ))}

            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
