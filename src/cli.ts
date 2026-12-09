#!/usr/bin/env node
// mcp-evals validate <config.json>          check config + cases, connect servers, list tools (no API call)
// mcp-evals run <config.json> [options]     run the evals (calls the Anthropic API)
// mcp-evals report <results.json>           re-render report.md from saved results
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
import type { RunResult } from "./agent.js";
import { cost } from "./pricing.js";
import { markdownReport } from "./report.js";
import { connectAll, loadEval, runEval } from "./runner.js";
import { summarize } from "./stats.js";

const HELP = `mcp-evals: measure whether an MCP server actually helps an agent.

Usage:
  mcp-evals validate <config.json>
  mcp-evals run <config.json> [--runs N] [--configs a,b] [--cases id,id] [--limit N]
                              [--model ID] [--concurrency N] [--out DIR] [--yes]
  mcp-evals report <results.json>

run calls the Anthropic API (ANTHROPIC_API_KEY, read from the environment or ./.env).
It prints the number of API conversations first and asks for --yes above 200.`;

async function main() {
  try { process.loadEnvFile?.(".env"); } catch { /* no .env: fine */ }
  const [cmd, file, ...rest] = process.argv.slice(2);
  if (!cmd || cmd === "--help" || cmd === "-h" || !file) { console.log(HELP); process.exit(cmd ? 1 : 0); }
  const { values: a } = parseArgs({
    args: rest,
    options: {
      runs: { type: "string" }, configs: { type: "string" }, cases: { type: "string" }, limit: { type: "string" },
      model: { type: "string" }, concurrency: { type: "string" }, out: { type: "string" }, yes: { type: "boolean" },
    },
  });

  if (cmd === "report") {
    const saved = JSON.parse(await readFile(file, "utf8")) as { model: string; effort: string; title?: string; results: RunResult[]; cases: { id: string; tags: string[] }[]; judgeModel?: string; durationS?: number };
    const summaries = summarize(saved.results, saved.cases as never, saved.model, saved.judgeModel);
    process.stdout.write(markdownReport({ ...saved, summaries }));
    return;
  }

  const loaded = await loadEval(file);
  const { cfg } = loaded;
  if (a.runs) cfg.runs = Number(a.runs);
  if (a.model) cfg.model = a.model;
  if (a.concurrency) cfg.concurrency = Number(a.concurrency);
  if (a.cases) { const ids = new Set(a.cases.split(",")); loaded.cases = loaded.cases.filter((c) => ids.has(c.id)); }
  if (a.limit) loaded.cases = loaded.cases.slice(0, Number(a.limit));
  const only = a.configs?.split(",");

  if (cmd === "validate") {
    const conns = await connectAll(cfg, only);
    for (const [id, conn] of conns) {
      console.log(`${id}: ${conn ? `${conn.tools.length} tool(s): ${conn.tools.map((t) => t.name).join(", ")}` : "no tools (baseline)"}`);
      await conn?.close();
    }
    const n = loaded.cases.length * conns.size * cfg.runs;
    console.log(`${loaded.cases.length} case(s) OK; a run would make ${n} agent conversation(s) with ${cfg.model}.`);
    return;
  }
  if (cmd !== "run") { console.log(HELP); process.exit(1); }

  const configs = cfg.configs.filter((c) => !only || only.includes(c.id)).map((c) => c.id);
  const total = loaded.cases.length * configs.length * cfg.runs;
  console.log(`${total} agent conversation(s): ${loaded.cases.length} case(s) × ${configs.join("/")} × ${cfg.runs} pass(es), model ${cfg.model}`);
  if (total > 200 && !a.yes) { console.error("More than 200 conversations: re-run with --yes to confirm."); process.exit(1); }

  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic({ maxRetries: 4 });
  const start = Date.now();
  let spent = 0;
  const { results, aborted } = await runEval({
    loaded, client: client.messages, configs: only,
    onResult: (r, done, n) => {
      spent += cost(cfg.model, r.usage) ?? 0;
      console.log(`[${done}/${n}] ${r.pass ? "✓" : "✗"} ${r.config.padEnd(12)} p${r.run} ${r.case.padEnd(24)} ${(r.latencyMs / 1000).toFixed(1)}s ${r.toolCalls.join(">") || "-"}${r.error ? `  (${r.error})` : ""}  $${spent.toFixed(3)}`);
    },
    shouldAbort: (r) => /^(BadRequestError|AuthenticationError|PermissionDeniedError|NotFoundError)/.test(r.error ?? ""),
  });
  if (aborted) { console.error(`\nAborted: the API rejected the requests: ${aborted}`); process.exit(1); }

  const durationS = Math.round((Date.now() - start) / 1000);
  const summaries = summarize(results, loaded.cases, cfg.model, cfg.judge?.model);
  const md = markdownReport({ model: cfg.model, effort: cfg.effort, summaries, results, durationS });
  const out = a.out ?? path.join("results", new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19));
  await mkdir(out, { recursive: true });
  await writeFile(path.join(out, "results.json"), JSON.stringify({
    date: new Date().toISOString(), model: cfg.model, effort: cfg.effort, judgeModel: cfg.judge?.model, durationS,
    cases: loaded.cases.map((c) => ({ id: c.id, tags: c.tags })), summaries, results,
  }, null, 2));
  await writeFile(path.join(out, "report.md"), md);
  console.log("\n" + md + `\nSaved to ${out}/`);
}

main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
