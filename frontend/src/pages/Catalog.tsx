import { useState } from "react";
import { Product } from "../api/client";
import { ProductItem } from "../components/ProductItem";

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

  return (
    <section>
      <h1>Products</h1>
      {notice ? <p role="alert">{notice}</p> : null}
      <div className="catalog">

        {products.map((product) => (
          <ProductItem
            key={product.id}
            product={product}
            quantity={quantity[product.id] ?? 1}
            onQuantity={(productId, next) => setQuantity({ ...quantity, [productId]: next })}
            onAdd={onAdd}
          />
        ))}

      </div>

    </section>
  );
}
