import { describe, expect, it } from "vitest";
import { check, getPath } from "../src/assertions.js";
import { assertionSchema } from "../src/schema.js";

const A = (x: unknown) => assertionSchema.parse(x);
const answer = { invoices: ["F2026-0001", "f2026-0002"], gap: { type: "none", amount: 0.004 }, note: "Paid in full" };

describe("assertions", () => {
  it("reads dot paths", () => {
    expect(getPath(answer, "gap.type")).toBe("none");
    expect(getPath(answer, "gap.missing.deeper")).toBeUndefined();
    expect(getPath("text")).toBe("text");
  });

  it("contains / notContains / regex, case-insensitive by default", () => {
    expect(check(A({ type: "contains", value: "paid IN" , path: "note" }), answer, []).pass).toBe(true);
    expect(check(A({ type: "contains", value: "paid IN", path: "note", ignoreCase: false }), answer, []).pass).toBe(false);
    expect(check(A({ type: "notContains", value: "overdue" }), "Paid in full", []).pass).toBe(true);
    expect(check(A({ type: "regex", pattern: "^paid" }), "Paid in full", []).pass).toBe(true);
    expect(check(A({ type: "regex", pattern: "^paid", flags: "" }), "Paid in full", []).pass).toBe(false);
  });

  it("equals, setEquals (order and case ignored), numberClose", () => {
    expect(check(A({ type: "equals", path: "gap.type", value: "none" }), answer, []).pass).toBe(true);
    expect(check(A({ type: "equals", path: "gap", value: { type: "none", amount: 0.004 } }), answer, []).pass).toBe(true);
    expect(check(A({ type: "setEquals", path: "invoices", value: ["F2026-0002", "F2026-0001"] }), answer, []).pass).toBe(true);
    expect(check(A({ type: "setEquals", path: "invoices", value: ["F2026-0001"] }), answer, []).pass).toBe(false);
    expect(check(A({ type: "setEquals", path: "note", value: [] }), answer, []).pass).toBe(false);
    expect(check(A({ type: "numberClose", path: "gap.amount", value: 0 }), answer, []).pass).toBe(true);
    expect(check(A({ type: "numberClose", path: "gap.amount", value: 0, tolerance: 0.001 }), answer, []).pass).toBe(false);
    expect(check(A({ type: "numberClose", path: "note", value: 0 }), answer, []).pass).toBe(false);
  });

  it("asserts on tool calls", () => {
    const calls = ["search", "match", "match"];
    expect(check(A({ type: "toolCalled", name: "match", minTimes: 2 }), "", calls).pass).toBe(true);
    expect(check(A({ type: "toolCalled", name: "balance" }), "", calls)).toMatchObject({ pass: false, detail: "called 0 time(s)" });
    expect(check(A({ type: "toolNotCalled", name: "search" }), "", calls).pass).toBe(false);
    expect(check(A({ type: "maxToolCalls", value: 3 }), "", calls).pass).toBe(true);
    expect(check(A({ type: "maxToolCalls", value: 2 }), "", calls).pass).toBe(false);
  });

  it("rejects unknown assertion types", () => {
    expect(() => A({ type: "vibes" })).toThrow();
  });
});
