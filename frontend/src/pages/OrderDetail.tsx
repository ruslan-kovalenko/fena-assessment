import { formatMinor, Order } from "../api/client";

export function OrderDetail({
  order,
  loading,
  now = new Date(),
  onPayment,
  onRefund,
  onConfirmation,
}: {
  order: Order;
  loading?: boolean;
  now?: Date;
  onPayment?: (outcome: "success" | "failure") => void;
  onRefund?: () => void;
  onConfirmation?: (outcome: "success" | "failure") => void;
}) {
  const currency = order.currency;
  const beforeDeadline = order.deadline ? now.getTime() < new Date(order.deadline).getTime() : false;
  const awaiting = order.orderStatus === "awaiting_payment" && beforeDeadline;
  const waitingConfirmation = order.confirmation?.status === "waiting";
  const paid = order.orderStatus === "paid";
  return (
    <section>
      <h1>Order {order.reference}</h1>
      {loading ? <p role="status">The request is still finishing. Wait for the result.</p> : null}
      <p>
        {order.orderStatus} / {order.paymentStatus}
      </p>
      <p>Created {order.createdAt}</p>
      <ul>
        {(order.lines ?? []).map((line) => (
          <li key={line.productId}>
            {line.productName} × {line.quantity}
          </li>
        ))}
      </ul>
      <p>Discount {formatMinor(order.discountMinor ?? 0, currency)}</p>
      <p>Tax {formatMinor(order.taxMinor ?? 0, currency)}</p>
      <p>Total {formatMinor(order.payableMinor, currency)}</p>
      {order.confirmation ? <p>Confirmation {order.confirmation.status}</p> : null}
      <div className="row">
        {awaiting ? (
          <>
            <button className="primary" type="button" onClick={() => onPayment?.("success")}>
              Simulate successful payment
            </button>
            <button type="button" onClick={() => onPayment?.("failure")}>
              Simulate unsuccessful payment
            </button>
          </>
        ) : null}
        {paid && waitingConfirmation ? (
          <button className="primary" type="button" onClick={() => onConfirmation?.("success")}>
            Simulate confirmation success
          </button>
        ) : null}
        {paid && waitingConfirmation ? (
          <button type="button" onClick={() => onConfirmation?.("failure")}>
            Simulate confirmation failure
          </button>
        ) : null}
        {paid ? (
          <button className={waitingConfirmation ? undefined : "primary"} type="button" onClick={() => onRefund?.()}>
            Request full refund
          </button>
        ) : null}
      </div>
    </section>
  );
}
