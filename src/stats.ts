// Aggregates run results per configuration and compares configurations case by case.
import type { RunResult } from "./agent.js";
import { addUsage, cost, emptyUsage } from "./pricing.js";
import type { EvalCase } from "./schema.js";

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const stdev = (xs: number[]) => {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((s, x) => s + (x - m) ** 2, 0) / (xs.length - 1));
};
const quantile = (xs: number[], q: number) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]!;
};
const round = (x: number, d = 1) => Math.round(x * 10 ** d) / 10 ** d;

export interface ConfigSummary {
  config: string;
  runs: number;
  passes: number;
  /** Pass rate over all runs, %. */
  passRate: number;
  /** Std dev of the per-pass pass rate across passes, percentage points. */
  passRateStdev: number;
  byTag: Record<string, number>;
  meanScore: number;
  stableCases: number;
  unstableCases: number;
  neverPassedCases: number;
  inputTokensPerRun: number;
  outputTokensPerRun: number;
  costPerRun: number | null;
  totalCost: number | null;
  latencyP50s: number;
  latencyP95s: number;
  turnsPerRun: number;
  toolCallsPerRun: number;
  toolErrorsPerRun: number;
  /** % of runs with at least one tool error. */
  runsWithToolErrors: number;
  /** Most frequent tool error messages. */
  topToolErrors: { message: string; count: number }[];
  /** % of runs that called each tool at least once. */
  toolUsage: Record<string, number>;
  errors: Record<string, number>;
}

export function summarize(results: RunResult[], cases: EvalCase[], model: string, judgeModel?: string): ConfigSummary[] {
  const tagsOf = new Map(cases.map((c) => [c.id, c.tags]));
  return [...new Set(results.map((r) => r.config))].map((config) => {
    const rs = results.filter((r) => r.config === config);
    const passes = [...new Set(rs.map((r) => r.run))].sort((a, b) => a - b);
    const perPass = passes.map((p) => 100 * mean(rs.filter((r) => r.run === p).map((r) => +r.pass)));
    const byCase = new Map<string, boolean[]>();
    for (const r of rs) byCase.set(r.case, [...(byCase.get(r.case) ?? []), r.pass]);
    const tags = [...new Set(rs.flatMap((r) => tagsOf.get(r.case) ?? []))].sort();
    const costs = rs.map((r) => {
      const c = cost(model, r.usage);
      const j = r.judge ? (judgeModel ? cost(judgeModel, r.judge.usage) : null) : 0;
      return c === null || j === null ? null : c + j;
    });
    const known = costs.every((c) => c !== null);
    const tools = [...new Set(rs.flatMap((r) => r.toolCalls))].sort();
    const errors: Record<string, number> = {};
    for (const r of rs) if (r.error) errors[r.error] = (errors[r.error] ?? 0) + 1;
    const total = rs.reduce((u, r) => addUsage(u, r.usage), emptyUsage());
    return {
      config,
      runs: rs.length,
      passes: passes.length,
      passRate: round(100 * mean(rs.map((r) => +r.pass))),
      passRateStdev: round(stdev(perPass)),
      byTag: Object.fromEntries(tags.map((t) => [t, round(100 * mean(rs.filter((r) => tagsOf.get(r.case)?.includes(t)).map((r) => +r.pass)))])),
      meanScore: round(mean(rs.map((r) => r.score)), 3),
      stableCases: [...byCase.values()].filter((v) => v.every(Boolean)).length,
      unstableCases: [...byCase.values()].filter((v) => v.some(Boolean) && !v.every(Boolean)).length,
      neverPassedCases: [...byCase.values()].filter((v) => !v.some(Boolean)).length,
      inputTokensPerRun: Math.round((total.input + total.cacheRead + total.cacheWrite) / Math.max(1, rs.length)),
      outputTokensPerRun: Math.round(total.output / Math.max(1, rs.length)),
      costPerRun: known ? round(mean(costs as number[]), 5) : null,
      totalCost: known ? round((costs as number[]).reduce((a, b) => a + b, 0), 4) : null,
      latencyP50s: round(quantile(rs.map((r) => r.latencyMs), 0.5) / 1000),
      latencyP95s: round(quantile(rs.map((r) => r.latencyMs), 0.95) / 1000),
      turnsPerRun: round(mean(rs.map((r) => r.turns))),
      toolCallsPerRun: round(mean(rs.map((r) => r.toolCalls.length))),
      toolErrorsPerRun: round(mean(rs.map((r) => r.toolErrors ?? 0))),
      runsWithToolErrors: round(100 * mean(rs.map((r) => +((r.toolErrors ?? 0) > 0)))),
      topToolErrors: topMessages(rs.flatMap((r) => r.toolErrorSamples ?? [])),
      toolUsage: Object.fromEntries(tools.map((t) => [t, round(100 * mean(rs.map((r) => +r.toolCalls.includes(t))))])),
      errors,
    };
  });
}

function topMessages(xs: string[]): { message: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const x of xs) counts.set(x, (counts.get(x) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([message, count]) => ({ message, count }));
}

export interface CaseDiff { case: string; a: number; b: number }

/** Cases whose pass rate differs between config a and config b (pass rates in %). */
export function compare(results: RunResult[], a: string, b: string): { better: CaseDiff[]; worse: CaseDiff[] } {
  const rate = (cfg: string, id: string) => {
    const rs = results.filter((r) => r.config === cfg && r.case === id);
    return rs.length ? round(100 * mean(rs.map((r) => +r.pass)), 0) : NaN;
  };
  const ids = [...new Set(results.map((r) => r.case))].sort();
  const diffs = ids.map((id) => ({ case: id, a: rate(a, id), b: rate(b, id) })).filter((d) => !Number.isNaN(d.a) && !Number.isNaN(d.b) && d.a !== d.b);
  return { better: diffs.filter((d) => d.b > d.a), worse: diffs.filter((d) => d.b < d.a) };
}
