import { render, screen } from "@testing-library/react";
import { OrderList } from "../../src/pages/OrderList";
import { OrderDetail } from "../../src/pages/OrderDetail";
import { Order } from "../../src/api/client";

test("explains an empty list and rechecks the action matrix", () => {
  render(<OrderList orders={[]} onOpen={() => undefined} />);
  expect(screen.getByText("There are no orders yet. Browse products to place one.")).toBeInTheDocument();
  render(
    <OrderList
      orders={[
        {
          id: "1",
          reference: "ORD-1",
          email: "ada@example.com",
          currency: "GBP",
          orderStatus: "awaiting_payment",
          paymentStatus: "unpaid",
          payableMinor: 10,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ]}
      onOpen={() => undefined}
    />,
  );
  expect(screen.getByRole("columnheader", { name: "Reference" })).toBeInTheDocument();
  expect(screen.getByRole("columnheader", { name: "Placed" })).toBeInTheDocument();
  expect(screen.getByRole("columnheader", { name: "Order status" })).toBeInTheDocument();
  expect(screen.getByText("2026-01-01")).toBeInTheDocument();
  expect(screen.getByText("awaiting_payment")).toHaveClass("status-awaiting_payment");
  expect(screen.getByText("unpaid")).toHaveClass("status-unpaid");
  const future = "2099-01-01T00:00:00.000Z";
  const base: Order = {
    id: "1",
    reference: "ORD-1",
    email: "ada@example.com",
    currency: "GBP",
    orderStatus: "awaiting_payment",
    paymentStatus: "unpaid",
    payableMinor: 10,
    createdAt: "2026-01-01T00:00:00.000Z",
    deadline: future,
  };
  const view = render(<OrderDetail order={base} />);
  expect(screen.getByRole("button", { name: "Simulate successful payment" }).className).toContain("primary");
  view.rerender(
    <OrderDetail
      order={{
        ...base,
        orderStatus: "paid",
        paymentStatus: "paid",
        confirmation: { status: "waiting", attemptCount: 0, nextAttemptAt: null, body: "" },
      }}
    />,
  );
  expect(screen.getByRole("button", { name: "Simulate confirmation success" }).className).toContain("primary");
  view.rerender(
    <OrderDetail
      order={{
        ...base,
        orderStatus: "expired",
        paymentStatus: "expired",
      }}
    />,
  );
  expect(screen.queryByRole("button", { name: "Simulate successful payment" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Request full refund" })).not.toBeInTheDocument();
});
