import { describe, expect, it } from "vitest";
import { ticketMessage } from "./report";

describe("ticketMessage", () => {
  it("puts the facts first and the quoted text last", () => {
    expect(ticketMessage(["Reported: review r1", "Course: Math"], "bad words")).toBe("Reported: review r1\nCourse: Math\n\nbad words");
    expect(ticketMessage(["Teacher asks to delete"])).toBe("Teacher asks to delete");
  });

  it("cuts the quote so the message fits the 2000-character column", () => {
    const m = ticketMessage(["head"], "x".repeat(5000));
    expect(m.length).toBe(2000);
    expect(m.startsWith("head\n\nxxx")).toBe(true);
  });
});
