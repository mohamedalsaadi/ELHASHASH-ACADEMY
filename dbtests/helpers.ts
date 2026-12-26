import { randomUUID } from "node:crypto";
import { vi } from "vitest";

if (!process.env.DATABASE_URL?.includes("@localhost:54329/dhirwa_e2e")) throw new Error("dbtests run only on the throwaway database: npm run test:db");

export const { db } = await import("@/lib/db");

/** `n` calls that start together. */
export const together = <T>(n: number, call: (i: number) => Promise<T>) => Promise.all(Array.from({ length: n }, (_, i) => call(i)));

export async function person(data: { role?: "STUDENT" | "PARENT"; email?: string; phone?: string } = {}) {
  const phone = data.phone ?? `+97150${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`;
  return db.user.create({ data: { name: "Test Person", passwordHash: "x", role: "STUDENT", ...data, phone } });
}

/** The seeded UAE course's package: 400 AED. */
export const sku = () => db.sku.findFirstOrThrow({ where: { active: true, currency: "AED", price: 40_000, course: { slug: "ae-12-math-e2e" } } });

export async function orderFor(userId: string, data: { couponId?: string; status?: "PENDING" | "FAILED" | "EXPIRED"; beneficiaryId?: string; expiresAt?: Date; createdAt?: Date } = {}) {
  const s = await sku();
  return db.order.create({
    data: {
      userId, gateway: "ZIINA", currency: "AED", subtotal: 40_000, discount: 0, total: 40_000, gatewayOrderId: `pi_${randomUUID()}`,
      expiresAt: new Date(Date.now() + 3_600_000), ...data, items: { create: [{ skuId: s.id, price: 40_000 }] },
    },
  });
}

/** Ziina, answering from `intents`. Every other address is refused, so nothing leaves the machine. */
export function fakeZiina(intents: Record<string, object | "down"> = {}) {
  process.env.ZIINA_API_KEY = "test";
  const made: { expiry?: string; amount: number }[] = [];
  vi.stubGlobal("fetch", async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    if (!url.startsWith("https://api-v2.ziina.com/")) throw new Error(`blocked: ${url}`);
    if (url.endsWith("/payment_intent")) {
      const body = JSON.parse(String(init?.body));
      const id = `pi_${randomUUID()}`;
      made.push(body);
      intents[id] = { id, status: "requires_payment_instrument", amount: body.amount, currency_code: "AED", redirect_url: `https://pay.test/${id}` };
      return Response.json(intents[id]);
    }
    const hit = intents[url.split("/").pop()!];
    return !hit || hit === "down" ? new Response("no", { status: 503 }) : Response.json(hit);
  });
  return { intents, made };
}
