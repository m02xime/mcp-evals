// Markdown report: summary table, per-tag table, case-level comparison against the first config.
import type { RunResult } from "./agent.js";
import { compare, type ConfigSummary } from "./stats.js";

const usd = (x: number | null) => (x === null ? "n/a" : x < 0.01 ? `$${x.toFixed(4)}` : `$${x.toFixed(3)}`);

export function markdownReport(opts: {
  title?: string;
  model: string;
  effort: string;
  summaries: ConfigSummary[];
  results: RunResult[];
  durationS?: number;
}): string {
  const { summaries: s, results } = opts;
  const ids = s.map((x) => x.config);
  const row = (label: string, f: (x: ConfigSummary) => string) => `| ${label} | ${s.map(f).join(" | ")} |`;
  const total = s.every((x) => x.totalCost !== null) ? s.reduce((a, x) => a + (x.totalCost ?? 0), 0) : null;
  const casesPerConfig = s[0] ? s[0].runs / Math.max(1, s[0].passes) : 0;
  const tags = [...new Set(s.flatMap((x) => Object.keys(x.byTag)))].sort();

  const lines = [
    `# ${opts.title ?? "MCP eval report"}`,
    "",
    `Model \`${opts.model}\`, effort \`${opts.effort}\`, ${casesPerConfig} cases × ${s[0]?.passes ?? 0} pass(es) per config` +
      `${opts.durationS !== undefined ? `, ${opts.durationS} s` : ""}, total cost ${usd(total)}.`,
    "",
    `| Metric | ${ids.join(" | ")} |`,
    `|---|${ids.map(() => "---:").join("|")}|`,
    row("**Pass rate** (± std dev across passes)", (x) => `**${x.passRate} %** ± ${x.passRateStdev}`),
    row("Mean score (partial credit)", (x) => String(x.meanScore)),
    row("Cases always / sometimes / never passed", (x) => `${x.stableCases} / ${x.unstableCases} / ${x.neverPassedCases}`),
    row("Input tokens / run", (x) => x.inputTokensPerRun.toLocaleString("en")),
    row("Output tokens / run", (x) => x.outputTokensPerRun.toLocaleString("en")),
    row("Cost / run", (x) => usd(x.costPerRun)),
    row("Latency p50 / p95", (x) => `${x.latencyP50s} s / ${x.latencyP95s} s`),
    row("Model turns / run", (x) => String(x.turnsPerRun)),
    row("Tool calls / run", (x) => String(x.toolCallsPerRun)),
    row("Tool errors / run (runs affected)", (x) => `${x.toolErrorsPerRun} (${x.runsWithToolErrors} %)`),
    row("Tools used (% of runs)", (x) => Object.entries(x.toolUsage).map(([t, p]) => `\`${t}\` ${p} %`).join("<br>") || "–"),
    row("Errors", (x) => Object.entries(x.errors).map(([e, n]) => `${e} (${n})`).join("<br>") || "–"),
  ];
  const noisy = s.filter((x) => x.runsWithToolErrors >= 10);
  if (noisy.length) {
    lines.push("", "> **Warning: tool errors.** Some runs got errors back from the MCP server. If they come from the infrastructure (rate limits, timeouts, server crashes) rather than from bad arguments, the pass rate measures the server's availability, not the tools' usefulness.");
    for (const x of noisy) lines.push(`> - \`${x.config}\`: ${x.runsWithToolErrors} % of runs; most frequent: ${x.topToolErrors.map((e) => `"${e.message.replace(/\|/g, "/")}" (${e.count})`).join(", ")}`);
  }
  if (tags.length) {
    lines.push("", "## Pass rate by tag", "", `| Tag | ${ids.join(" | ")} |`, `|---|${ids.map(() => "---:").join("|")}|`);
    for (const t of tags) lines.push(`| ${t} | ${s.map((x) => (x.byTag[t] === undefined ? "–" : `${x.byTag[t]} %`)).join(" | ")} |`);
  }
  if (ids.length > 1) {
    lines.push("", `## Case-level differences vs \`${ids[0]}\``, "");
    for (const other of ids.slice(1)) {
      const d = compare(results, ids[0]!, other);
      lines.push(`**${other}**: better on ${d.better.length} case(s), worse on ${d.worse.length}.`);
      for (const x of d.better) lines.push(`- ✅ \`${x.case}\`: ${x.a} % → ${x.b} %`);
      for (const x of d.worse) lines.push(`- ❌ \`${x.case}\`: ${x.a} % → ${x.b} %`);
      lines.push("");
    }
  }
  const failures = results.filter((r) => !r.pass);
  if (failures.length) {
    lines.push("## Failed runs", "", "| Config | Case | Run | Why |", "|---|---|---:|---|");
    for (const r of failures.slice(0, 50)) {
      const why = r.error ?? [...r.assertions.filter((a) => !a.pass).map((a) => `${a.assertion.type}${"path" in a.assertion && a.assertion.path ? ` ${a.assertion.path}` : ""}: ${a.detail ?? "failed"}`), ...(r.judge && !r.judge.pass ? [`judge: ${r.judge.reason}`] : [])].join("; ");
      lines.push(`| ${r.config} | ${r.case} | ${r.run} | ${why.replace(/\|/g, "\\|").slice(0, 200)} |`);
    }
    if (failures.length > 50) lines.push("", `… and ${failures.length - 50} more (see results.json).`);
  }
  return lines.join("\n") + "\n";
}
