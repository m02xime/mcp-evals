// Loads a config + cases, connects the MCP servers, runs every (case × config × pass).
import { readFile } from "node:fs/promises";
import path from "node:path";
import { runCase, systemPrompt, type MessagesClient, type RunResult } from "./agent.js";
import { makeJudge } from "./judge.js";
import { connect, type McpConnection } from "./mcp.js";
import { caseSchema, evalConfigSchema, type EvalCase, type EvalConfig } from "./schema.js";

export interface LoadedEval { cfg: EvalConfig; cases: EvalCase[]; baseDir: string }

export function parseCases(jsonl: string, source = "cases"): EvalCase[] {
  const cases = jsonl.split(/\r?\n/).map((l, i) => [l.trim(), i + 1] as const).filter(([l]) => l && !l.startsWith("//")).map(([l, n]) => {
    let raw: unknown;
    try { raw = JSON.parse(l); } catch { throw new Error(`${source}:${n}: invalid JSON`); }
    const r = caseSchema.safeParse(raw);
    if (!r.success) throw new Error(`${source}:${n}: ${r.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
    return r.data;
  });
  const dup = cases.map((c) => c.id).find((id, i, a) => a.indexOf(id) !== i);
  if (dup) throw new Error(`${source}: duplicate case id "${dup}"`);
  return cases;
}

export async function loadEval(configPath: string): Promise<LoadedEval> {
  const baseDir = path.dirname(path.resolve(configPath));
  const parsed = evalConfigSchema.safeParse(JSON.parse(await readFile(configPath, "utf8")));
  if (!parsed.success) throw new Error(`${configPath}: ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
  const cfg = parsed.data;
  const ids = cfg.configs.map((c) => c.id);
  if (new Set(ids).size !== ids.length) throw new Error(`${configPath}: duplicate config id`);
  for (const c of cfg.configs) {
    if (c.server?.type === "stdio" && c.server.cwd) c.server.cwd = path.resolve(baseDir, c.server.cwd);
    if (c.systemAppendFile) c.systemAppend = [c.systemAppend, await readFile(path.resolve(baseDir, c.systemAppendFile), "utf8")].filter(Boolean).join("\n\n");
  }
  const casesPath = path.resolve(baseDir, cfg.cases);
  const cases = parseCases(await readFile(casesPath, "utf8"), path.relative(process.cwd(), casesPath));
  for (const c of cases) {
    const unknown = (c.configs ?? []).filter((id) => !ids.includes(id));
    if (unknown.length) throw new Error(`case ${c.id}: unknown config(s) ${unknown.join(", ")}`);
    if (c.rubric && !cfg.judge) throw new Error(`case ${c.id} has a rubric but the config has no "judge"`);
    if (!c.expect.length && !c.rubric) throw new Error(`case ${c.id}: nothing to grade (add "expect" assertions or a "rubric")`);
    if (!cfg.answerSchema && c.expect.some((a) => "path" in a && a.path)) throw new Error(`case ${c.id}: "path" needs an answerSchema in the config`);
  }
  return { cfg, cases, baseDir };
}

export async function connectAll(cfg: EvalConfig, only?: string[]): Promise<Map<string, McpConnection | undefined>> {
  const conns = new Map<string, McpConnection | undefined>();
  for (const c of cfg.configs.filter((c) => !only || only.includes(c.id))) {
    conns.set(c.id, c.server ? await connect(c.server, c.tools) : undefined);
  }
  return conns;
}

export async function runEval(opts: {
  loaded: LoadedEval;
  client: MessagesClient;
  configs?: string[];
  onResult?: (r: RunResult, done: number, total: number) => void;
  /** Stop scheduling new runs (e.g. after a request-shape error). */
  shouldAbort?: (r: RunResult) => boolean;
}): Promise<{ results: RunResult[]; aborted?: string }> {
  const { cfg, cases } = opts.loaded;
  const selected = cfg.configs.filter((c) => !opts.configs || opts.configs.includes(c.id));
  if (!selected.length) throw new Error("no config selected");
  const conns = await connectAll(cfg, selected.map((c) => c.id));
  const judge = cfg.judge ? makeJudge(opts.client, cfg.judge.model) : undefined;
  const tasks: { c: EvalCase; configId: string; run: number }[] = [];
  for (let run = 1; run <= cfg.runs; run++)
    for (const conf of selected)
      for (const c of cases) if (!c.configs || c.configs.includes(conf.id)) tasks.push({ c, configId: conf.id, run });

  const results: RunResult[] = [];
  let next = 0;
  let aborted: string | undefined;
  const worker = async () => {
    while (next < tasks.length && !aborted) {
      const t = tasks[next++]!;
      const conf = selected.find((x) => x.id === t.configId)!;
      const r = await runCase({
        client: opts.client, cfg, configId: t.configId, run: t.run, c: t.c,
        conn: conns.get(t.configId), system: systemPrompt(cfg, conf.systemAppend), judge,
      });
      results.push(r);
      opts.onResult?.(r, results.length, tasks.length);
      if (opts.shouldAbort?.(r)) aborted = r.error;
    }
  };
  try {
    await Promise.all(Array.from({ length: cfg.concurrency }, worker));
  } finally {
    await Promise.all([...conns.values()].map((c) => c?.close().catch(() => undefined)));
  }
  // Keep the config file's order: the first config is the baseline of the comparison.
  const order = new Map(selected.map((c, i) => [c.id, i]));
  results.sort((a, b) => order.get(a.config)! - order.get(b.config)! || a.run - b.run || a.case.localeCompare(b.case));
  return { results, aborted };
}
