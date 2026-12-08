import { render, screen } from "@testing-library/react";
import { OrderDetail } from "../../src/pages/OrderDetail";

test("shows the saved breakdown without payment buttons", () => {
  render(
    <OrderDetail
      order={{
        id: "1",
        reference: "ORD-1",
        email: "ada@example.com",
        currency: "GBP",
        orderStatus: "awaiting_payment",
        paymentStatus: "unpaid",
        payableMinor: 2400,
        discountMinor: 0,
        taxMinor: 400,
        createdAt: "2026-01-01T00:00:00.000Z",
        lines: [{ productId: "chair", productName: "Chair", quantity: 2, unitPriceMinor: 1000, discountMinor: 0, taxMinor: 400 }],
      }}
    />,
  );
  expect(screen.getByText("Chair × 2")).toBeInTheDocument();
  expect(screen.getByText("Discount £0.00")).toBeInTheDocument();
  expect(screen.getByText("Tax £4.00")).toBeInTheDocument();
  expect(screen.getByText("Total £24.00")).toBeInTheDocument();
  expect(screen.getByText("Created 2026-01-01")).toBeInTheDocument();
  expect(screen.getByText("awaiting_payment")).toHaveClass("status-awaiting_payment");
  expect(screen.queryByRole("button", { name: "Simulate successful payment" })).not.toBeInTheDocument();
});
