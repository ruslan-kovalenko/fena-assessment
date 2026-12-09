import { Test } from "@nestjs/testing";
import { HttpError } from "../../src/http/http-error";
import { OrdersRepository } from "../../src/orders/orders.repository";
import { PaymentsRepository } from "../../src/payments/payments.repository";
import { PaymentsService } from "../../src/payments/payments.service";

const createdAt = new Date("2026-03-01T00:00:00.000Z");
const beforeDeadline = new Date("2026-03-01T00:09:00.000Z");
const deadline = new Date("2026-03-01T00:10:00.000Z");

describe("payments service", () => {
  const tx = {
    lock: jest.fn(),
    recordFailure: jest.fn(),
    recordSuccess: jest.fn(),
    insertConfirmation: jest.fn(),
    read: jest.fn(),
  };
  const payments = {
    transaction: jest.fn(async (work: (connection: typeof tx) => Promise<void>) => work(tx)),
    refundPaid: jest.fn(),
    exists: jest.fn(),
  };
  const orders = { findById: jest.fn() };

  async function service(): Promise<PaymentsService> {
    const moduleRef = await Test.createTestingModule({
      providers: [
        PaymentsService,
        { provide: PaymentsRepository, useValue: payments },
        { provide: OrdersRepository, useValue: orders },
      ],
    }).compile();
    return moduleRef.get(PaymentsService);
  }

  beforeEach(() => {
    jest.clearAllMocks();
    tx.lock.mockResolvedValue({ id: "order-1", orderStatus: "awaiting_payment", createdAt, payableMinor: 1200 });
    tx.read.mockResolvedValue({
      reference: "ORD-1",
      customerName: "Ada",
      email: "ada@example.com",
      deliveryCountry: "GB",
      currency: "GBP",
      lines: [{ productName: "Chair", quantity: 1, unitPriceMinor: 1000, discountMinor: 0, taxMinor: 200 }],
      discountMinor: 0,
      taxMinor: 200,
      payableMinor: 1200,
    });
    orders.findById.mockResolvedValue({ orderStatus: "paid", paymentStatus: "paid", confirmation: { status: "waiting" } });
  });

  it("keeps the order awaiting payment after each failed attempt", async () => {
    orders.findById.mockResolvedValue({ orderStatus: "awaiting_payment", paymentStatus: "failed" });
    const api = await service();
    await api.pay("order-1", "failure", beforeDeadline);
    await api.pay("order-1", "failure", beforeDeadline);
    expect(tx.recordFailure).toHaveBeenCalledTimes(2);
    expect(tx.insertConfirmation).not.toHaveBeenCalled();
  });

  it("marks a success paid and queues a waiting confirmation before the deadline", async () => {
    const paid = await (await service()).pay("order-1", "success", beforeDeadline);
    expect(tx.recordSuccess).toHaveBeenCalled();
    expect(tx.insertConfirmation).toHaveBeenCalled();
    expect(paid).toMatchObject({ orderStatus: "paid", paymentStatus: "paid", confirmation: { status: "waiting" } });
  });

  it("refuses success at the deadline and does not queue a confirmation", async () => {
    await expect((await service()).pay("order-1", "success", deadline)).rejects.toBeInstanceOf(HttpError);
    expect(tx.insertConfirmation).not.toHaveBeenCalled();
    expect(tx.recordSuccess).not.toHaveBeenCalled();
  });

  it("still requires a successful payment when the payable total is zero", async () => {
    tx.lock.mockResolvedValue({ id: "order-1", orderStatus: "awaiting_payment", createdAt, payableMinor: 0 });
    await (await service()).pay("order-1", "success", beforeDeadline);
    expect(tx.recordSuccess).toHaveBeenCalled();
  });

  it("refunds a paid order once and does not touch the confirmation", async () => {
    payments.refundPaid.mockResolvedValueOnce(true);
    orders.findById.mockResolvedValue({ orderStatus: "refunded", paymentStatus: "refunded" });
    const api = await service();
    await expect(api.refund("order-1", beforeDeadline)).resolves.toMatchObject({ orderStatus: "refunded", paymentStatus: "refunded" });
    payments.refundPaid.mockResolvedValueOnce(false);
    payments.exists.mockResolvedValueOnce(true);
    await expect(api.refund("order-1", beforeDeadline)).rejects.toMatchObject({ code: "REFUND_NOT_ALLOWED" });
    expect(tx.insertConfirmation).not.toHaveBeenCalled();
  });
});
