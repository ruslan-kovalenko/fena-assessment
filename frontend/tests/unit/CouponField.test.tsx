import { fireEvent, render, screen } from "@testing-library/react";
import { Checkout } from "../../src/pages/Checkout";

test("labels the discount code and reports a refusal", () => {
  const codes: string[] = [];
  render(
    <Checkout
      lines={[]}
      email="ada@example.com"
      coupon="ELEC10"
      preview={null}
      loading={false}
      errors={{ coupon: "That discount code has expired. Remove it or enter a current code." }}
      onEmail={() => undefined}
      onCoupon={(value) => codes.push(value)}
      onQuantity={() => undefined}
      onRemove={() => undefined}
      onPlace={() => undefined}
    />,
  );
  expect(screen.getByLabelText("Discount code")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Discount code"), { target: { value: "NEW" } });
  expect(codes).toEqual(["NEW"]);
  const coupon = screen.getByLabelText("Discount code");
  expect(coupon.closest(".field")?.querySelector(".field-error")).toHaveTextContent("expired");
  expect(screen.queryByRole("heading", { name: /ORD-/ })).not.toBeInTheDocument();
});
