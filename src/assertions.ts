// Code grading: deterministic assertions on the answer and on the tool calls.
import type { Assertion } from "./schema.js";

export interface AssertionResult {
  assertion: Assertion;
  pass: boolean;
  detail?: string;
}

export function getPath(value: unknown, path?: string): unknown {
  if (!path) return value;
  let cur: unknown = value;
  for (const key of path.split(".")) {
    if (cur === null || typeof cur !== "object") return undefined;
    cur = (cur as Record<string, unknown>)[key];
  }
  return cur;
}

const asText = (v: unknown): string => (typeof v === "string" ? v : v === undefined ? "" : JSON.stringify(v));
const norm = (xs: unknown) => (Array.isArray(xs) ? [...new Set(xs.map((x) => String(x).trim().toUpperCase()))].sort() : null);

function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * @param answer   the structured answer (object) or the final text (string)
 * @param toolCalls names of the tools called, in order (the final_answer tool excluded)
 */
export function check(a: Assertion, answer: unknown, toolCalls: string[]): AssertionResult {
  const r = (pass: boolean, detail?: string): AssertionResult => ({ assertion: a, pass, detail });
  switch (a.type) {
    case "contains":
    case "notContains": {
      const hay = asText(getPath(answer, a.path));
      const has = a.ignoreCase ? hay.toLowerCase().includes(a.value.toLowerCase()) : hay.includes(a.value);
      return a.type === "contains" ? r(has, has ? undefined : `"${a.value}" not found`) : r(!has, has ? `"${a.value}" found` : undefined);
    }
    case "regex": {
      const ok = new RegExp(a.pattern, a.flags).test(asText(getPath(answer, a.path)));
      return r(ok, ok ? undefined : `no match for /${a.pattern}/${a.flags}`);
    }
    case "equals": {
      const got = getPath(answer, a.path);
      const ok = deepEqual(got, a.value);
      return r(ok, ok ? undefined : `got ${asText(got)}`);
    }
    case "setEquals": {
      const got = norm(getPath(answer, a.path));
      const ok = got !== null && deepEqual(got, norm(a.value));
      return r(ok, ok ? undefined : `got ${asText(getPath(answer, a.path))}`);
    }
    case "numberClose": {
      const got = Number(getPath(answer, a.path));
      const ok = Number.isFinite(got) && Math.abs(got - a.value) <= a.tolerance;
      return r(ok, ok ? undefined : `got ${asText(getPath(answer, a.path))}`);
    }
    case "toolCalled": {
      const n = toolCalls.filter((t) => t === a.name).length;
      return r(n >= a.minTimes, n >= a.minTimes ? undefined : `called ${n} time(s)`);
    }
    case "toolNotCalled": {
      const n = toolCalls.filter((t) => t === a.name).length;
      return r(n === 0, n === 0 ? undefined : `called ${n} time(s)`);
    }
    case "maxToolCalls":
      return r(toolCalls.length <= a.value, toolCalls.length <= a.value ? undefined : `${toolCalls.length} calls`);
  }
}

export function checkAll(assertions: Assertion[], answer: unknown, toolCalls: string[]): AssertionResult[] {
  return assertions.map((a) => check(a, answer, toolCalls));
}
