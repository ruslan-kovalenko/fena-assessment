import { DraftLine } from "../draft";
import { formatMinor } from "../api/client";

export type Preview = {
  currency: string;
  lines: { productId: string; quantity: number; lineNetMinor: number; discountMinor: number; taxMinor: number }[];
  discountMinor: number;
  taxMinor: number;
  payableMinor: number;
};

export function Checkout({
  lines,
  email,
  coupon,
  preview,
  loading,
  message,
  onEmail,
  onCoupon,
  onQuantity,
  onRemove,
  onPlace,
}: {
  lines: DraftLine[];
  email: string;
  coupon: string;
  preview: Preview | null;
  loading: boolean;
  message?: string | null;
  onEmail: (value: string) => void;
  onCoupon: (value: string) => void;
  onQuantity: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
  onPlace: () => void;
}) {
  const currency = preview?.currency ?? "GBP";
  return (
    <section>
      <h1>Checkout</h1>
      {loading ? <p role="status">The request is still finishing. Wait for the result.</p> : null}
      {message ? <p role="alert">{message}</p> : null}
      <ul>
        {lines.map((line) => (
          <li key={line.productId}>
            {line.name}
            <label>
              Quantity
              <input type="number" min={1} value={line.quantity} onChange={(event) => onQuantity(line.productId, Number(event.target.value))} />
            </label>
            <button type="button" onClick={() => onRemove(line.productId)}>
              Remove
            </button>
          </li>
        ))}
      </ul>
      <label>
        Email
        <input value={email} onChange={(event) => onEmail(event.target.value)} />
      </label>
      <label>
        Discount code
        <input value={coupon} onChange={(event) => onCoupon(event.target.value)} />
      </label>
      {preview ? (
        <div>
          <p>Discount {formatMinor(preview.discountMinor, currency)}</p>
          <p>Tax {formatMinor(preview.taxMinor, currency)}</p>
          <p>Total {formatMinor(preview.payableMinor, currency)}</p>
        </div>
      ) : null}
      <button className="primary" type="button" onClick={onPlace}>
        Place order
      </button>
    </section>
  );
}
