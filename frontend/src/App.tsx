import { useEffect, useState } from "react";
import { ApiError, api, Order, Product } from "./api/client";
import { CheckoutErrors, checkoutErrorField } from "./checkout-error";
import { addToDraft, DraftLine } from "./draft";
import { clampQuantity, stockCeiling } from "./quantity";
import { Catalog } from "./pages/Catalog";
import { Checkout, Preview } from "./pages/Checkout";
import { OrderDetail } from "./pages/OrderDetail";
import { OrderList } from "./pages/OrderList";

type View = { name: "catalog" } | { name: "checkout" } | { name: "list" } | { name: "detail"; id: string };

function requestLines(current: DraftLine[]) {
  const lines = current.map((line) => ({ productId: line.productId, quantity: line.quantity }));

  return lines;
}

function replaceQuantity(current: DraftLine[], productId: string, quantity: number) {
  const next = current.map((line) =>
    line.productId === productId ? { ...line, quantity: clampQuantity(quantity, stockCeiling(line)) } : line,
  );

  return next;
}

function errorsFrom(error: unknown): CheckoutErrors {
  const message = error instanceof Error ? error.message : "Check the order and try again.";
  const field = checkoutErrorField(error instanceof ApiError ? error.code : "");

  return { [field]: message };
}

export function App() {
  const [view, setView] = useState<View>({ name: "catalog" });
  const [products, setProducts] = useState<Product[]>([]);
  const [draft, setDraft] = useState<DraftLine[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [coupon, setCoupon] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [checkoutErrors, setCheckoutErrors] = useState<CheckoutErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [order, setOrder] = useState<Order | null>(null);

  useEffect(() => {
    api<Product[]>("/products").then(setProducts).catch((error: Error) => setNotice(error.message));
  }, []);

  useEffect(() => {
    if (view.name !== "detail" || !order) return;
    const stillMoving = order.orderStatus === "awaiting_payment" || order.confirmation?.status === "waiting";
    if (!stillMoving) return;
    const timer = setInterval(() => {
      api<Order>(`/orders/${order.id}`).then(setOrder).catch(() => undefined);
    }, 1000);
    return () => clearInterval(timer);
  }, [view.name, order]);

  function clearCheckout() {
    setDraft([]);
    setEmail("");
    setCoupon("");
    setPreview(null);
    setCheckoutErrors({});
    setNotice(null);
  }

  function add(product: Product, quantity: number) {
    const next = addToDraft(draft, product, quantity);
    setDraft(next.lines);
    setNotice(next.message ?? null);
  }

  async function refreshPreview(next = { email, coupon, draft }) {
    if (!next.email || next.draft.length === 0) return;
    setLoading(true);
    setCheckoutErrors({});
    try {
      const body = await api<Preview>("/orders/preview", {
        method: "POST",
        body: JSON.stringify({
          email: next.email,
          couponCode: next.coupon,
          lines: requestLines(next.draft),
        }),
      });
      setPreview(body);
    } catch (error) {
      setPreview(null);
      setCheckoutErrors(errorsFrom(error));
    } finally {
      setLoading(false);
    }
  }

  async function place() {
    setLoading(true);
    setCheckoutErrors({});
    try {
      const created = await api<Order>("/orders", {
        method: "POST",
        body: JSON.stringify({
          email,
          couponCode: coupon,
          lines: requestLines(draft),
        }),
      });
      clearCheckout();
      setView({ name: "detail", id: created.id });
      setOrder(created);
    } catch (error) {
      setCheckoutErrors(errorsFrom(error));
    } finally {
      setLoading(false);
    }
  }

  async function openList() {
    setOrders(await api<Order[]>("/orders"));
    setView({ name: "list" });
  }

  async function openOrder(id: string) {
    setOrder(await api<Order>(`/orders/${id}`));
    setView({ name: "detail", id });
  }

  async function act(path: string, body?: unknown) {
    if (!order) return;
    setLoading(true);
    try {
      const next = await api<Order>(path, { method: "POST", body: JSON.stringify(body ?? {}) });
      setOrder(next);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The action was refused. Return to the order list.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main>
      <nav>
        <button type="button" onClick={() => setView({ name: "catalog" })}>
          Products
        </button>
        <button type="button" onClick={() => setView({ name: "checkout" })}>
          Checkout
        </button>
        <button type="button" onClick={() => void openList()}>
          Orders
        </button>
      </nav>
      {view.name === "catalog" ? <Catalog products={products} onAdd={add} notice={notice} /> : null}
      {view.name === "checkout" ? (
        <Checkout
          lines={draft}
          email={email}
          coupon={coupon}
          preview={preview}
          loading={loading}
          errors={checkoutErrors}
          onEmail={(value) => {
            setEmail(value);
            void refreshPreview({ email: value, coupon, draft });
          }}
          onCoupon={(value) => {
            setCoupon(value);
            void refreshPreview({ email, coupon: value, draft });
          }}
          onQuantity={(productId, quantity) => {
            const next = replaceQuantity(draft, productId, quantity);
            setDraft(next);
            void refreshPreview({ email, coupon, draft: next });
          }}
          onRemove={(productId) => setDraft(draft.filter((line) => line.productId !== productId))}
          onPlace={() => void place()}
        />
      ) : null}
      {view.name === "list" ? <OrderList orders={orders} onOpen={(id) => void openOrder(id)} /> : null}
      {view.name === "detail" && order ? (
        <OrderDetail
          order={order}
          loading={loading}
          onPayment={(outcome) => void act(`/orders/${order.id}/payments`, { outcome })}
          onRefund={() => void act(`/orders/${order.id}/refund`)}
          onConfirmation={(outcome) => void act(`/orders/${order.id}/confirmation`, { outcome })}
        />
      ) : null}
      {view.name === "detail" && message ? <p role="alert">{message}</p> : null}
    </main>
  );
}
