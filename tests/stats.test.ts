import { describe, expect, it } from "vitest";
import type { RunResult } from "../src/agent.js";
import { cost } from "../src/pricing.js";
import { caseSchema } from "../src/schema.js";
import { compare, summarize } from "../src/stats.js";

const run = (config: string, c: string, run: number, pass: boolean, tools: string[] = []): RunResult => ({
  case: c, config, run, answer: "", toolCalls: tools, toolErrors: 0, toolErrorSamples: [], turns: 1 + tools.length, assertions: [], pass, score: +pass,
  usage: { input: 1000, output: 100, cacheRead: 0, cacheWrite: 0 }, latencyMs: 1000 * run, apiLatencyMs: 900, stopReasons: [],
});
const cases = [caseSchema.parse({ id: "a", prompt: "?", tags: ["easy"], expect: [] }), caseSchema.parse({ id: "b", prompt: "?", tags: ["hard"], expect: [] })];

describe("summarize / compare", () => {
  const results = [
    run("base", "a", 1, true), run("base", "b", 1, false), run("base", "a", 2, true), run("base", "b", 2, false),
    run("srv", "a", 1, true, ["t"]), run("srv", "b", 1, true, ["t", "u"]), run("srv", "a", 2, true, ["t"]), run("srv", "b", 2, false, ["t"]),
  ];

  it("computes pass rate, variance across passes, stability, tags, tool usage and cost", () => {
    const [base, srv] = summarize(results, cases, "claude-haiku-5-5");
    expect(base).toMatchObject({ config: "base", passRate: 50, passRateStdev: 0, stableCases: 1, neverPassedCases: 1, byTag: { easy: 100, hard: 0 } });
    expect(srv).toMatchObject({ passRate: 75, stableCases: 1, unstableCases: 1, toolCallsPerRun: 1.3, toolUsage: { t: 100, u: 25 } });
    expect(srv!.passRateStdev).toBeCloseTo(35.4, 1); // passes at 100 % and 50 %
    expect(srv!.costPerRun).toBeCloseTo(cost("claude-haiku-5-5", { input: 1000, output: 100, cacheRead: 0, cacheWrite: 0 })!, 6);
    expect(summarize(results, cases, "unknown-model")[0]!.costPerRun).toBeNull();
  });

  it("counts tool errors and surfaces the most frequent messages", async () => {
    const { markdownReport } = await import("../src/report.js");
    const noisy = [run("srv", "a", 1, false, ["t"]), run("srv", "b", 1, true, ["t"])];
    noisy[0]!.toolErrors = 2;
    noisy[0]!.toolErrorSamples = ["t: Too many requests"];
    const [s] = summarize(noisy, cases, "claude-haiku-5-5");
    expect(s).toMatchObject({ toolErrorsPerRun: 1, runsWithToolErrors: 50, topToolErrors: [{ message: "t: Too many requests", count: 1 }] });
    const md = markdownReport({ model: "m", effort: "low", summaries: [s!], results: noisy });
    expect(md).toContain("Warning: tool errors");
    expect(md).toContain("t: Too many requests");
  });

  it("lists cases that got better or worse", () => {
    expect(compare(results, "base", "srv")).toEqual({ better: [{ case: "b", a: 0, b: 50 }], worse: [] });
  });
});
