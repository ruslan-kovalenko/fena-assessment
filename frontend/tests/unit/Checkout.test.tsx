import { render, screen } from "@testing-library/react";
import { Checkout } from "../../src/pages/Checkout";
import { addToDraft } from "../../src/draft";

test("shows server totals, a duplicate warning, and a loading message", () => {
  const duplicate = addToDraft([{ productId: "chair", name: "Chair", quantity: 1 }], { id: "chair", name: "Chair" }, 2);
  expect(duplicate.message).toContain("Change the quantity on the existing line.");
  render(
    <Checkout
      lines={[{ productId: "chair", name: "Chair", quantity: 1 }]}
      email="ada@example.com"
      coupon=""
      loading
      message={duplicate.message}
      preview={{
        currency: "GBP",
        lines: [],
        discountMinor: 0,
        taxMinor: 1,
        payableMinor: 7,
      }}
      onEmail={() => undefined}
      onCoupon={() => undefined}
      onQuantity={() => undefined}
      onRemove={() => undefined}
      onPlace={() => undefined}
    />,
  );
  expect(screen.getByText("Discount £0.00")).toBeInTheDocument();
  expect(screen.getByText("Tax £0.01")).toBeInTheDocument();
  expect(screen.getByText("Total £0.07")).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("The request is still finishing. Wait for the result.");
  expect(screen.getByRole("alert")).toHaveTextContent("Change the quantity on the existing line.");
});
