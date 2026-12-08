import { DraftLine } from "../draft";
import { Currency, formatMinor } from "../api/client";
import { CheckoutErrors } from "../checkout-error";
import { CheckoutLine } from "../components/CheckoutLine";
import { stockCeiling } from "../quantity";

export type PreviewLine = {
  productId: string;
  quantity: number;
  lineNetMinor: number;
  discountMinor: number;
  taxMinor: number;
};

export type Preview = {
  currency: Currency;
  lines: PreviewLine[];
  discountMinor: number;
  taxMinor: number;
  payableMinor: number;
};

function CheckoutTotals({ preview, currency }: { preview: Preview; currency: Currency }) {
  return (
    <div className="totals">
      <p>Discount {formatMinor(preview.discountMinor, currency)}</p>
      <p>Tax {formatMinor(preview.taxMinor, currency)}</p>
      <p>Total {formatMinor(preview.payableMinor, currency)}</p>
    </div>
  );
}

function quantityErrorFor(line: DraftLine, message: string | undefined, anyOver: boolean): string | undefined {
  if (!message) return undefined;

  const ceiling = stockCeiling(line);

  if (!anyOver || (ceiling !== undefined && line.quantity > ceiling)) return message;

  return undefined;
}

export function Checkout({
  lines,
  email,
  coupon,
  preview,
  loading,
  errors,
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
  errors?: CheckoutErrors;
  onEmail: (value: string) => void;
  onCoupon: (value: string) => void;
  onQuantity: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
  onPlace: () => void;
}) {
  const currency = preview?.currency ?? "GBP";
  const anyOver = lines.some((line) => {
    const ceiling = stockCeiling(line);
    return ceiling !== undefined && line.quantity > ceiling;
  });

  return (
    <section className="checkout">
      <h1>Checkout</h1>
      {loading ? <p role="status">The request is still finishing. Wait for the result.</p> : null}
      <div className="checkout-grid">
        <ul className="checkout-lines">

          {lines.map((line) => (
            <CheckoutLine
              key={line.productId}
              line={line}
              error={quantityErrorFor(line, errors?.quantity, anyOver)}
              onQuantity={onQuantity}
              onRemove={onRemove}
            />
          ))}

        </ul>
        {errors?.quantity && lines.length === 0 ? <p className="field-error" role="alert">{errors.quantity}</p> : null}
        <div className="field">
          <label>
            Email
            <input value={email} aria-invalid={Boolean(errors?.email)} onChange={(event) => onEmail(event.target.value)} />
          </label>
          {errors?.email ? <p className="field-error" role="alert">{errors.email}</p> : null}
        </div>
        <div className="field">
          <label>
            Discount code
            <input value={coupon} aria-invalid={Boolean(errors?.coupon)} onChange={(event) => onCoupon(event.target.value)} />
          </label>
          {errors?.coupon ? <p className="field-error" role="alert">{errors.coupon}</p> : null}
        </div>
      </div>
      {preview ? <CheckoutTotals preview={preview} currency={currency} /> : null}
      {errors?.form ? <p className="field-error" role="alert">{errors.form}</p> : null}
      <button className="primary place-order" type="button" onClick={onPlace}>
        Place order
      </button>
    </section>
  );
}
