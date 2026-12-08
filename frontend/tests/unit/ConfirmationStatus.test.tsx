import { render, screen } from "@testing-library/react";
import { OrderDetail } from "../../src/pages/OrderDetail";
import { Order } from "../../src/api/client";

const order: Order = {
  id: "1",
  reference: "ORD-1",
  email: "ada@example.com",
  currency: "GBP",
  orderStatus: "paid",
  paymentStatus: "paid",
  payableMinor: 100,
  createdAt: "2026-01-01T00:00:00.000Z",
  confirmation: { status: "waiting", attemptCount: 0, nextAttemptAt: null, body: "Order ORD-1" },
};

test("shows waiting and the confirmation actions", () => {
  render(<OrderDetail order={order} />);
  expect(screen.getByText("Confirmation waiting")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Simulate confirmation success" }).className).toContain("primary");
  expect(screen.getByRole("button", { name: "Simulate confirmation failure" }).className).not.toContain("primary");
  expect(screen.getByRole("button", { name: "Request full refund" }).className).not.toContain("primary");
});
