import { render, screen } from "@testing-library/react";
import { Checkout } from "../../src/pages/Checkout";
import { addToDraft } from "../../src/draft";

const chair = {
  productId: "chair",
  name: "Chair",
  quantity: 1,
  inStock: 4,
  allowSellingWhenOutOfStock: false,
};

test("shows server totals, a field error under email, and a loading message", () => {
  const duplicate = addToDraft([chair], { id: "chair", name: "Chair", inStock: 4, allowSellingWhenOutOfStock: false }, 2);
  expect(duplicate.message).toContain("Change the quantity on the existing line.");
  render(
    <Checkout
      lines={[chair]}
      email="ada@example.com"
      coupon=""
      loading
      errors={{ email: "No customer uses that email. Check the address and try again." }}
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
  const email = screen.getByLabelText("Email");
  expect(email.closest(".field")).toHaveTextContent("No customer uses that email. Check the address and try again.");
  expect(email.closest(".field")?.querySelector(".field-error")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Place order" })).toHaveClass("place-order");
});
