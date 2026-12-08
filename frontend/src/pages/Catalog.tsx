import { FormEvent, useState } from "react";
import { Product } from "../api/client";

export function Catalog({
  products,
  onAdd,
  notice,
}: {
  products: Product[];
  onAdd: (product: Product, quantity: number) => void;
  notice?: string | null;
}) {
  const [quantity, setQuantity] = useState<Record<string, number>>({});
  function submit(event: FormEvent, product: Product) {
    event.preventDefault();
    onAdd(product, quantity[product.id] ?? 1);
  }
  return (
    <section>
      <h1>Products</h1>
      {notice ? <p role="alert">{notice}</p> : null}
      {products.map((product) => (
        <form key={product.id} className="card" onSubmit={(event) => submit(event, product)}>
          <h2>{product.name}</h2>
          <p>{product.shortDescription}</p>
          <p>Category: {product.category ?? "none"}</p>
          <p>Available: {product.inStock}</p>
          <p>{product.allowSellingWhenOutOfStock ? "Sale is allowed when none remain." : "Sale stops when none remain."}</p>
          <p>
            {Object.entries(product.prices)
              .map(([currency, amount]) => `${currency} ${amount}`)
              .join(", ")}
          </p>
          <label>
            Quantity
            <input
              type="number"
              min={1}
              value={quantity[product.id] ?? 1}
              onChange={(event) => setQuantity({ ...quantity, [product.id]: Number(event.target.value) })}
            />
          </label>
          <button className="primary" type="submit">
            Add
          </button>
        </form>
      ))}
    </section>
  );
}
