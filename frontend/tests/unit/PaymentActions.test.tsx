import { render, screen } from "@testing-library/react";
import { OrderDetail } from "../../src/pages/OrderDetail";
import { Order } from "../../src/api/client";

function order(extra: Partial<Order>): Order {
  return {
    id: "1",
    reference: "ORD-1",
    email: "ada@example.com",
    currency: "GBP",
    orderStatus: "awaiting_payment",
    paymentStatus: "unpaid",
    payableMinor: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    deadline: "2099-01-01T00:00:00.000Z",
    ...extra,
  };
}

test("offers payment actions before the deadline, including a zero total", () => {
  const view = render(<OrderDetail order={order({})} loading />);
  const primary = screen.getByRole("button", { name: "Simulate successful payment" });
  expect(primary.className).toContain("primary");
  expect(screen.getByRole("button", { name: "Simulate unsuccessful payment" }).className).not.toContain("primary");
  expect(screen.getByRole("status")).toHaveTextContent("still finishing");
  view.rerender(<OrderDetail order={order({ deadline: "2000-01-01T00:00:00.000Z" })} />);
  expect(screen.queryByRole("button", { name: "Simulate successful payment" })).not.toBeInTheDocument();
});
