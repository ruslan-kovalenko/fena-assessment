import { OrderStatus, PaymentStatus } from "../api/client";

export function StatusBadge({ status }: { status: OrderStatus | PaymentStatus }) {
  return <span className={`status status-${status}`}>{status}</span>;
}
