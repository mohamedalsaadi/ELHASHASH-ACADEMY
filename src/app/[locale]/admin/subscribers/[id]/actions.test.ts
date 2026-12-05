import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  db: { user: { findUnique: vi.fn() }, entitlement: { updateMany: vi.fn(async () => ({ count: 2 })) } },
  findUserByPhone: vi.fn(),
  eraseAccount: vi.fn(),
  redirectLocal: vi.fn(async (path: string) => {
    throw new Error(`redirect ${path}`);
  }),
}));

vi.mock("@/lib/db", () => ({ db: h.db }));
vi.mock("@/lib/user-phone", () => ({ findUserByPhone: h.findUserByPhone }));
vi.mock("@/lib/erasure", () => ({ eraseAccount: h.eraseAccount }));
vi.mock("@/lib/redirect-locale", () => ({ redirectLocal: h.redirectLocal }));
vi.mock("@/lib/site-log", () => ({ logEvent: vi.fn() }));
vi.mock("@/lib/staff", () => ({ requireAdmin: vi.fn(async () => ({ id: "admin-1" })) }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { moveChildToParent } from "./actions";

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const yearsAgo = (n: number) => new Date(Date.UTC(new Date().getUTCFullYear() - n, 0, 1));
const move = () => moveChildToParent(null, form({ userId: "kid", parentPhone: "0501234567" }));

describe("moveChildToParent", () => {
  beforeEach(() => vi.clearAllMocks());

  it("moves the courses to the parent before erasing the child, then opens the parent", async () => {
    h.db.user.findUnique.mockResolvedValue({ role: "STUDENT", dateOfBirth: yearsAgo(10), deletedAt: null });
    h.findUserByPhone.mockResolvedValue({ id: "mum", role: "PARENT", deletedAt: null });
    await expect(move()).rejects.toThrow("redirect /admin/subscribers/mum");
    expect(h.db.entitlement.updateMany).toHaveBeenCalledWith({ where: { userId: "kid" }, data: { userId: "mum" } });
    expect(h.eraseAccount).toHaveBeenCalledWith("kid");
    expect(h.db.entitlement.updateMany.mock.invocationCallOrder[0]).toBeLessThan(h.eraseAccount.mock.invocationCallOrder[0]);
  });

  it("refuses a student aged 13 or over", async () => {
    h.db.user.findUnique.mockResolvedValue({ role: "STUDENT", dateOfBirth: yearsAgo(15), deletedAt: null });
    expect(await move()).toEqual({ error: "not_child" });
    expect(h.eraseAccount).not.toHaveBeenCalled();
  });

  it("refuses a phone that is not a parent account", async () => {
    h.db.user.findUnique.mockResolvedValue({ role: "STUDENT", dateOfBirth: yearsAgo(10), deletedAt: null });
    h.findUserByPhone.mockResolvedValue({ id: "x", role: "STUDENT", deletedAt: null });
    expect(await move()).toEqual({ error: "no_parent" });
    expect(h.db.entitlement.updateMany).not.toHaveBeenCalled();
    expect(h.eraseAccount).not.toHaveBeenCalled();
  });
});
