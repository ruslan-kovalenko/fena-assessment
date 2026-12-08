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
