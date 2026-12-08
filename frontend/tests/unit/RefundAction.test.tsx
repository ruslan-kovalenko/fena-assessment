import { render, screen } from "@testing-library/react";
import { OrderDetail } from "../../src/pages/OrderDetail";
import { Order } from "../../src/api/client";

const base: Order = {
  id: "1",
  reference: "ORD-1",
  email: "ada@example.com",
  currency: "GBP",
  orderStatus: "paid",
  paymentStatus: "paid",
  payableMinor: 100,
  createdAt: "2026-01-01T00:00:00.000Z",
  confirmation: { status: "delivered", attemptCount: 1, nextAttemptAt: null, body: "" },
};

test("offers a full refund only for a paid order and shows loading", () => {
  const view = render(<OrderDetail order={base} loading />);
  const button = screen.getByRole("button", { name: "Request full refund" });
  expect(button.className).toContain("primary");
  expect(screen.getByRole("status")).toHaveTextContent("still finishing");
  view.rerender(<OrderDetail order={{ ...base, orderStatus: "awaiting_payment", paymentStatus: "unpaid", confirmation: null }} />);
  expect(screen.queryByRole("button", { name: "Request full refund" })).not.toBeInTheDocument();
});
