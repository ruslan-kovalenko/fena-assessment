import { fireEvent, render, screen } from "@testing-library/react";
import { Catalog } from "../../src/pages/Catalog";
import { Product } from "../../src/api/client";

const product: Product = {
  id: "chair",
  name: "Chair",
  shortDescription: "A wooden chair",
  category: "furniture",
  inStock: 4,
  allowSellingWhenOutOfStock: false,
  prices: { GBP: 1000, EUR: 1200 },
};

test("shows product facts and refuses a second selection", async () => {
  const added: string[] = [];
  const view = render(<Catalog products={[product]} onAdd={(item) => added.push(item.id)} />);
  expect(view.container.querySelector(".catalog")).toBeInTheDocument();
  expect(view.container.querySelector(".card")).toBeInTheDocument();
  expect(screen.getByText("Chair")).toBeInTheDocument();
  expect(screen.getByText("A wooden chair")).toBeInTheDocument();
  expect(screen.getByText("Category: furniture")).toBeInTheDocument();
  expect(screen.getByText("Available: 4")).toBeInTheDocument();
  expect(screen.getByText("Sale stops when none remain.")).toBeInTheDocument();
  expect(screen.getByText("GBP 1000, EUR 1200")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  view.rerender(
    <Catalog
      products={[product]}
      notice="This product is already in the order. Change the quantity on the checkout screen."
      onAdd={() => undefined}
    />,
  );
  expect(screen.getByRole("alert")).toHaveTextContent("Change the quantity on the checkout screen.");
  expect(added).toEqual(["chair"]);
});

test("blocks adding a product when none remain, including one that may be sold past stock", () => {
  const soldOut: Product = { ...product, id: "keyboard", name: "Keyboard", inStock: 0, allowSellingWhenOutOfStock: true };
  const added: string[] = [];
  render(<Catalog products={[product, soldOut]} onAdd={(item) => added.push(item.id)} />);
  const soldOutForm = screen.getByRole("heading", { name: "Keyboard" }).closest("form");
  const add = soldOutForm?.querySelector("button");
  expect(add).toBeDisabled();
  fireEvent.click(add!);
  expect(added).toEqual([]);
});

test("stops the quantity at the available stock", () => {
  render(<Catalog products={[product]} onAdd={() => undefined} />);
  const input = screen.getByLabelText("Quantity");
  expect(input).toHaveAttribute("max", "4");
  fireEvent.change(input, { target: { value: "9" } });
  expect(screen.getByLabelText("Quantity")).toHaveValue(4);
});
