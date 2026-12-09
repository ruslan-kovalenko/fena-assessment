import { fireEvent, render, screen } from "@testing-library/react";
import { App } from "../../src/App";
import { Product } from "../../src/api/client";

const chair: Product = {
  id: "chair",
  name: "Chair",
  shortDescription: "A wooden chair",
  category: "furniture",
  inStock: 4,
  allowSellingWhenOutOfStock: false,
  prices: { GBP: 1000 },
};

function json(body: unknown, status = 200): Promise<Response> {
  return Promise.resolve({ ok: status < 400, status, json: async () => body } as Response);
}

test("clears checkout after the order is placed", async () => {
  window.fetch = jest.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.endsWith("/products")) return json([chair]);
    if (url.endsWith("/orders/preview")) {
      return json({ currency: "GBP", lines: [], discountMinor: 0, taxMinor: 200, payableMinor: 1200 });
    }
    if (url.endsWith("/orders") && init?.method === "POST") {
      return json({
        id: "1",
        reference: "ORD-9",
        email: "ada@example.com",
        currency: "GBP",
        orderStatus: "awaiting_payment",
        paymentStatus: "unpaid",
        payableMinor: 1200,
        discountMinor: 0,
        taxMinor: 200,
        createdAt: "2026-01-01T00:00:00.000Z",
        deadline: "2099-01-01T00:00:00.000Z",
        lines: [{ productId: "chair", productName: "Chair", quantity: 1, unitPriceMinor: 1000, discountMinor: 0, taxMinor: 200 }],
      });
    }
    return json([]);
  }) as typeof window.fetch;

  render(<App />);
  await screen.findByRole("heading", { name: "Chair" });
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  fireEvent.click(screen.getByRole("button", { name: "Checkout" }));
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ada@example.com" } });
  fireEvent.change(screen.getByLabelText("Discount code"), { target: { value: "TECH10" } });
  fireEvent.click(screen.getByRole("button", { name: "Place order" }));
  await screen.findByRole("heading", { name: "Order ORD-9" });
  fireEvent.click(screen.getByRole("button", { name: "Checkout" }));
  expect(screen.queryByText("Chair")).not.toBeInTheDocument();
  expect(screen.getByLabelText("Email")).toHaveValue("");
  expect(screen.getByLabelText("Discount code")).toHaveValue("");
  expect(screen.queryByText(/Total/)).not.toBeInTheDocument();
});
