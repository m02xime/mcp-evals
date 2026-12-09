// One run = one agent conversation on one case with one configuration.
// Manual tool loop so that every turn, tool call, token and millisecond is measured.
import type Anthropic from "@anthropic-ai/sdk";
import { checkAll, type AssertionResult } from "./assertions.js";
import type { McpConnection } from "./mcp.js";
import { emptyUsage, type Usage } from "./pricing.js";
import type { EvalCase, EvalConfig } from "./schema.js";

/** The subset of the Anthropic SDK the loop needs (lets tests plug in a scripted fake). */
export interface MessagesClient {
  create(params: Anthropic.MessageCreateParamsNonStreaming): Promise<Anthropic.Message>;
}

export const FINAL_ANSWER_TOOL = "final_answer";

export interface RunResult {
  case: string;
  config: string;
  run: number;
  answer: unknown;
  toolCalls: string[];
  /** Tool calls that returned an error (bad arguments, server error, rate limit...). */
  toolErrors: number;
  /** Up to 3 distinct tool error messages, to tell model mistakes from infrastructure noise. */
  toolErrorSamples: string[];
  turns: number;
  usage: Usage;
  latencyMs: number;
  apiLatencyMs: number;
  stopReasons: string[];
  assertions: AssertionResult[];
  judge?: { pass: boolean; reason: string; usage: Usage };
  pass: boolean;
  /** Fraction of checks passed (assertions + judge), 0..1. */
  score: number;
  error?: string;
}

// Keywords that strict schemas reject are not used: the final answer tool is not strict,
// its arguments are graded as given.
export function toApiTools(conn: McpConnection | undefined, answerSchema?: Record<string, unknown>): Anthropic.Tool[] {
  const tools: Anthropic.Tool[] = (conn?.tools ?? []).map((t) => ({
    name: t.name,
    description: t.description ?? "",
    input_schema: { type: "object", ...t.inputSchema } as Anthropic.Tool.InputSchema,
  }));
  if (answerSchema) {
    tools.push({
      name: FINAL_ANSWER_TOOL,
      description: "Record your final answer. Call it once, at the end. It is the only answer that is graded.",
      input_schema: { type: "object", ...answerSchema } as Anthropic.Tool.InputSchema,
    });
  }
  return tools;
}

export function systemPrompt(cfg: EvalConfig, append?: string): string {
  let s = cfg.system;
  if (cfg.answerSchema) s += `\n\nAlways finish by calling the ${FINAL_ANSWER_TOOL} tool, once.`;
  if (append) s += `\n\n${append}`;
  return s;
}

export async function runCase(opts: {
  client: MessagesClient;
  cfg: EvalConfig;
  configId: string;
  run: number;
  c: EvalCase;
  conn?: McpConnection;
  system: string;
  judge?: (c: EvalCase, answer: unknown, toolCalls: string[]) => Promise<{ pass: boolean; reason: string; usage: Usage }>;
}): Promise<RunResult> {
  const { client, cfg, c, conn } = opts;
  const tools = toApiTools(conn, cfg.answerSchema);
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: c.prompt }];
  const usage = emptyUsage();
  const toolCalls: string[] = [];
  let toolErrors = 0;
  const toolErrorSamples: string[] = [];
  const stopReasons: string[] = [];
  let answer: unknown;
  let turns = 0;
  let apiMs = 0;
  let nudged = false;
  let error: string | undefined;
  const t0 = performance.now();

  try {
    while (turns < cfg.maxTurns) {
      turns++;
      const s = performance.now();
      const res = await client.create({
        model: cfg.model,
        max_tokens: cfg.maxTokens,
        system: opts.system,
        ...(tools.length ? { tools, tool_choice: { type: "auto" as const } } : {}),
        output_config: { effort: cfg.effort },
        cache_control: { type: "ephemeral" },
        messages,
      });
      apiMs += performance.now() - s;
      usage.input += res.usage.input_tokens;
      usage.output += res.usage.output_tokens;
      usage.cacheRead += res.usage.cache_read_input_tokens ?? 0;
      usage.cacheWrite += res.usage.cache_creation_input_tokens ?? 0;
      stopReasons.push(res.stop_reason ?? "null");
      if (res.stop_reason === "refusal") { error = "refusal"; break; }
      if (res.stop_reason === "max_tokens") { error = "max_tokens reached"; break; }
      messages.push({ role: "assistant", content: res.content });

      const calls = res.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
      if (!calls.length) {
        const text = res.content.filter((b): b is Anthropic.TextBlock => b.type === "text").map((b) => b.text).join("\n").trim();
        if (!cfg.answerSchema) { answer = text; break; }
        if (nudged) break;
        nudged = true; // structured mode: one reminder, then give up
        messages.push({ role: "user", content: `Record your conclusion by calling the ${FINAL_ANSWER_TOOL} tool.` });
        continue;
      }
      const final = calls.find((b) => b.name === FINAL_ANSWER_TOOL);
      for (const b of calls) if (b.name !== FINAL_ANSWER_TOOL) toolCalls.push(b.name);
      if (final) { answer = final.input; break; }

      const results: Anthropic.ToolResultBlockParam[] = await Promise.all(
        calls.map(async (b) => {
          const r = conn ? await conn.call(b.name, b.input) : { text: `Unknown tool: ${b.name}`, isError: true };
          if (r.isError) {
            toolErrors++;
            const sample = `${b.name}: ${r.text.slice(0, 160)}`;
            if (toolErrorSamples.length < 3 && !toolErrorSamples.includes(sample)) toolErrorSamples.push(sample);
          }
          return { type: "tool_result" as const, tool_use_id: b.id, content: r.text, is_error: r.isError };
        }),
      );
      messages.push({ role: "user", content: results });
    }
    if (answer === undefined && !error) error = turns >= cfg.maxTurns ? "too many turns" : "no final answer";
  } catch (e) {
    error = e instanceof Error ? `${e.constructor.name}: ${e.message}` : String(e);
  }

  const assertions = answer === undefined ? c.expect.map((a) => ({ assertion: a, pass: false, detail: "no answer" })) : checkAll(c.expect, answer, toolCalls);
  let judge: RunResult["judge"];
  if (c.rubric && opts.judge && answer !== undefined) {
    try { judge = await opts.judge(c, answer, toolCalls); }
    catch (e) { judge = { pass: false, reason: `judge error: ${e instanceof Error ? e.message : e}`, usage: emptyUsage() }; }
  }
  const checks = [...assertions.map((a) => a.pass), ...(c.rubric ? [judge?.pass ?? false] : [])];
  const pass = !error && checks.length > 0 && checks.every(Boolean);
  return {
    case: c.id, config: opts.configId, run: opts.run, answer, toolCalls, toolErrors, toolErrorSamples, turns, usage,
    latencyMs: Math.round(performance.now() - t0), apiLatencyMs: Math.round(apiMs), stopReasons,
    assertions, judge, pass, score: checks.length ? checks.filter(Boolean).length / checks.length : 0, error,
  };
}
