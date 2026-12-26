import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  db: { order: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() } },
  applyPaymentOutcome: vi.fn(),
  revokeOrder: vi.fn(),
}));

vi.mock("@/generated/prisma/client", () => ({
  Prisma: {
    PrismaClientKnownRequestError: class extends Error {
      code: string;
      constructor(message: string, options: { code: string }) {
        super(message);
        this.code = options.code;
      }
    },
  },
}));
vi.mock("@/lib/db", () => ({ db: h.db }));
vi.mock("@/lib/payments", () => ({ applyPaymentOutcome: h.applyPaymentOutcome, revokeOrder: h.revokeOrder }));
vi.mock("@/lib/log-error", () => ({ logWarn: vi.fn(async () => {}) }));

import { Prisma } from "@/generated/prisma/client";
import { handleRevenueCatEvent, type RcEvent } from "./revenuecat";

// 100 AED on the web sells at the 129.99 tier.
const pending = { id: "order-1", userId: "student-1", gateway: "APPLE", status: "PENDING", total: 12_999, vat: 0, currency: "AED", gatewayFee: 2_510 };

const buy = (over: Partial<RcEvent> = {}): RcEvent => ({
  id: "evt-1",
  type: "NON_RENEWING_PURCHASE",
  app_user_id: "student-1",
  product_id: "dhirwa_tier_129",
  store: "APP_STORE",
  environment: "PRODUCTION",
  transaction_id: "tx-1",
  subscriber_attributes: { dhirwa_order: { value: "order-1" } },
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  h.applyPaymentOutcome.mockResolvedValue(true);
  h.revokeOrder.mockResolvedValue(true);
  h.db.order.update.mockResolvedValue({});
});

describe("handleRevenueCatEvent: purchase", () => {
  it("pays the order the app named, with the store's own cut and its transaction id", async () => {
    h.db.order.findFirst.mockResolvedValueOnce(pending);
    expect(await handleRevenueCatEvent(buy({ tax_percentage: 0.05 / 1.05, commission_percentage: 0.15 }))).toBe("granted");
    expect(h.db.order.update).toHaveBeenCalledWith({
      where: { id: "order-1" },
      data: { gatewayFee: 12_999 - Math.round(12_999 * (1 - 0.05 / 1.05) * 0.85), gatewayFeeSource: "STORE", gatewayOrderId: "rc:tx-1" },
    });
    expect(h.applyPaymentOutcome).toHaveBeenCalledWith("order-1", "rc:evt-1", { kind: "paid", amount: 12_999, currency: "AED" }, expect.anything(), { ledger: true });
  });

  it("grants a sandbox purchase without money rows", async () => {
    h.db.order.findFirst.mockResolvedValueOnce(pending);
    await handleRevenueCatEvent(buy({ environment: "SANDBOX" }));
    expect(h.applyPaymentOutcome.mock.calls[0][4]).toEqual({ ledger: false });
  });

  it("falls back to the newest pending order for that product when the attribute is missing", async () => {
    h.db.order.findFirst.mockResolvedValueOnce(pending);
    expect(await handleRevenueCatEvent(buy({ subscriber_attributes: null }))).toBe("granted");
    expect(h.db.order.findFirst).toHaveBeenCalledTimes(1);
    expect(h.db.order.findFirst.mock.calls[0][0].where).toMatchObject({ userId: "student-1", gateway: "APPLE", status: "PENDING", gatewayOrderId: { startsWith: "dhirwa_tier_129:" } });
  });

  it("refuses a product that is not the order's price", async () => {
    h.db.order.findFirst.mockResolvedValueOnce({ ...pending, total: 9_999 }).mockResolvedValueOnce(null);
    expect(await handleRevenueCatEvent(buy())).toBe("unmatched");
    expect(h.applyPaymentOutcome).not.toHaveBeenCalled();
  });

  it("ignores an unknown product and an already paid order", async () => {
    expect(await handleRevenueCatEvent(buy({ product_id: "something_else" }))).toBe("ignored");
    h.db.order.findFirst.mockResolvedValueOnce({ ...pending, status: "PAID" });
    expect(await handleRevenueCatEvent(buy())).toBe("replay");
    expect(h.applyPaymentOutcome).not.toHaveBeenCalled();
  });

  it("leaves a refunded order as it is: its own purchase is a replay, another one needs the owner", async () => {
    const refunded = { ...pending, status: "REFUNDED", gatewayOrderId: "rc:tx-1" };
    h.db.order.findFirst.mockResolvedValue(refunded);
    expect(await handleRevenueCatEvent(buy())).toBe("replay");
    expect(await handleRevenueCatEvent(buy({ id: "evt-2", transaction_id: "tx-2" }))).toBe("unmatched");
    h.db.order.findFirst.mockReset();
    expect(h.db.order.update).not.toHaveBeenCalled();
    expect(h.applyPaymentOutcome).not.toHaveBeenCalled();
  });

  it("never pays a second order with the same store transaction", async () => {
    h.db.order.findFirst.mockResolvedValueOnce(pending);
    h.db.order.update.mockRejectedValueOnce(new Prisma.PrismaClientKnownRequestError("Unique", { code: "P2002", clientVersion: "test" }));
    expect(await handleRevenueCatEvent(buy())).toBe("replay");
    expect(h.applyPaymentOutcome).not.toHaveBeenCalled();
  });
});

describe("handleRevenueCatEvent: refund", () => {
  const cancel = (over: Partial<RcEvent> = {}): RcEvent => ({ id: "evt-9", type: "CANCELLATION", app_user_id: "student-1", transaction_id: "tx-1", cancel_reason: "CUSTOMER_SUPPORT", ...over });

  it("takes the access back from the order that transaction paid", async () => {
    h.db.order.findUnique.mockResolvedValueOnce({ id: "order-1", userId: "student-1" });
    expect(await handleRevenueCatEvent(cancel())).toBe("revoked");
    expect(h.db.order.findUnique).toHaveBeenCalledWith({ where: { gatewayOrderId: "rc:tx-1" }, select: { id: true, userId: true } });
    expect(h.revokeOrder).toHaveBeenCalledWith("order-1", expect.objectContaining({ revenuecat: "evt-9" }));
  });

  it("ignores a refund for someone else's or an unknown transaction", async () => {
    h.db.order.findUnique.mockResolvedValueOnce({ id: "order-1", userId: "other" });
    expect(await handleRevenueCatEvent(cancel())).toBe("ignored");
    h.db.order.findUnique.mockResolvedValueOnce(null);
    expect(await handleRevenueCatEvent(cancel())).toBe("ignored");
    expect(h.revokeOrder).not.toHaveBeenCalled();
  });
});
