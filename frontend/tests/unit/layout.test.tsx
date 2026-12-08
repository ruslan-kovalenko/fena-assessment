import { render, screen } from "@testing-library/react";
import { Catalog } from "../../src/pages/Catalog";
import { Checkout } from "../../src/pages/Checkout";
import { OrderDetail } from "../../src/pages/OrderDetail";
import { OrderList } from "../../src/pages/OrderList";
import { Order, Product } from "../../src/api/client";

const product: Product = {
  id: "chair",
  name: "Chair",
  shortDescription: "A wooden chair",
  category: "furniture",
  inStock: 4,
  allowSellingWhenOutOfStock: false,
  prices: { GBP: 1000 },
};

const order: Order = {
  id: "1",
  reference: "ORD-1",
  email: "ada@example.com",
  currency: "GBP",
  orderStatus: "paid",
  paymentStatus: "paid",
  payableMinor: 100,
  createdAt: "2026-01-01T00:00:00.000Z",
};

test("groups catalog cards, checkout totals, and order actions for spaced layout", () => {
  const catalog = render(<Catalog products={[product]} onAdd={() => undefined} />);
  expect(catalog.container.querySelector(".catalog .card")).toBeInTheDocument();

  const checkout = render(
    <Checkout
      lines={[{ productId: "chair", name: "Chair", quantity: 1, inStock: 4, allowSellingWhenOutOfStock: false }]}
      email=""
      coupon=""
      preview={{ currency: "GBP", lines: [], discountMinor: 0, taxMinor: 0, payableMinor: 0 }}
      loading={false}
      onEmail={() => undefined}
      onCoupon={() => undefined}
      onQuantity={() => undefined}
      onRemove={() => undefined}
      onPlace={() => undefined}
    />,
  );
  expect(screen.getByText("Discount £0.00").parentElement).toHaveClass("totals");
  expect(checkout.container.querySelector(".checkout-line")).toBeInTheDocument();
  expect(checkout.container.querySelector(".checkout-grid")).toBeInTheDocument();

  const list = render(<OrderList orders={[order]} onOpen={() => undefined} />);
  expect(list.container.querySelector("table.orders")).toBeInTheDocument();

  const detail = render(<OrderDetail order={order} />);
  expect(detail.container.querySelector(".row")).toBeInTheDocument();
});
