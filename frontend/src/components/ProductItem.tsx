import { FormEvent } from "react";
import { Product } from "../api/client";
import { clampQuantity, stockCeiling } from "../quantity";

export function ProductItem({
  product,
  quantity,
  onQuantity,
  onAdd,
}: {
  product: Product;
  quantity: number;
  onQuantity: (productId: string, quantity: number) => void;
  onAdd: (product: Product, quantity: number) => void;
}) {
  const ceiling = stockCeiling(product);
  const shown = clampQuantity(quantity, ceiling);

  function submit(event: FormEvent) {
    event.preventDefault();

    if (shown < 1) return;

    onAdd(product, shown);
  }

  const priceLabels = Object.entries(product.prices).map(([currency, amount]) => `${currency} ${amount}`);

  const prices = priceLabels.join(", ");

  return (
    <form className="card" onSubmit={submit}>
      <h2>{product.name}</h2>
      <p>{product.shortDescription}</p>
      <p>Category: {product.category ?? "none"}</p>
      <p>Available: {product.inStock}</p>
      <p>{product.allowSellingWhenOutOfStock ? "Sale is allowed when none remain." : "Sale stops when none remain."}</p>
      <p>{prices}</p>
      <label>
        Quantity
        <input
          type="number"
          min={ceiling === 0 ? 0 : 1}
          max={ceiling}
          value={shown}
          disabled={ceiling === 0}
          onChange={(event) => onQuantity(product.id, clampQuantity(Number(event.target.value), ceiling))}
        />
      </label>
      <button className="primary" type="submit" disabled={shown < 1}>
        Add
      </button>
    </form>
  );
}
