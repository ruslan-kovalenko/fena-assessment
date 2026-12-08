import { DraftLine } from "../draft";
import { clampQuantity, stockCeiling } from "../quantity";

export function CheckoutLine({
  line,
  error,
  onQuantity,
  onRemove,
}: {
  line: DraftLine;
  error?: string;
  onQuantity: (productId: string, quantity: number) => void;
  onRemove: (productId: string) => void;
}) {
  const ceiling = stockCeiling(line);
  const shown = clampQuantity(line.quantity, ceiling);

  return (
    <li className="checkout-line">
      <span>{line.name}</span>
      <div className="line-actions">
      <div className="field">
        <label>
          Quantity
          <input
            type="number"
            min={ceiling === 0 ? 0 : 1}
            max={ceiling}
            value={shown}
            disabled={ceiling === 0}
            aria-invalid={Boolean(error)}
            onChange={(event) => onQuantity(line.productId, clampQuantity(Number(event.target.value), ceiling))}
          />
        </label>
        {error ? <p className="field-error" role="alert">{error}</p> : null}
      </div>
      <button type="button" onClick={() => onRemove(line.productId)}>
        Remove
      </button>
      </div>
    </li>
  );
}
