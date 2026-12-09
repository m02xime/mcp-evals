// Config file and case format (validated with zod).
import { z } from "zod";

export const serverSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("stdio"),
    command: z.string(),
    args: z.array(z.string()).default([]),
    cwd: z.string().optional(),
    /** Extra env vars for the server process. "${VAR}" is replaced from the eval process env. */
    env: z.record(z.string(), z.string()).default({}),
  }),
  z.object({
    type: z.literal("http"),
    url: z.string().url(),
    headers: z.record(z.string(), z.string()).default({}),
  }),
]);
export type ServerSpec = z.infer<typeof serverSchema>;

export const configEntrySchema = z.object({
  /** Short id used in reports, e.g. "no-tools", "v1", "v2". */
  id: z.string().regex(/^[\w.-]+$/),
  /** Omit for the no-tools baseline. */
  server: serverSchema.optional(),
  /** Only expose these tools (default: all tools the server lists). */
  tools: z.array(z.string()).optional(),
  /** Text appended to the system prompt for this config only (e.g. pasted context for a no-tools baseline). */
  systemAppend: z.string().optional(),
  /** Same, read from a file (path relative to the config file). */
  systemAppendFile: z.string().optional(),
});
export type ConfigEntry = z.infer<typeof configEntrySchema>;

export const evalConfigSchema = z.object({
  /** Path to the JSONL cases file, relative to the config file. */
  cases: z.string(),
  model: z.string().default("claude-haiku-5-5"),
  effort: z.enum(["low", "medium", "high", "xhigh", "max"]).default("medium"),
  runs: z.number().int().min(1).default(3),
  concurrency: z.number().int().min(1).default(4),
  maxTurns: z.number().int().min(1).default(10),
  maxTokens: z.number().int().min(256).default(8000),
  system: z.string().default("You are a helpful assistant. Use the tools available to you when they help."),
  /**
   * Optional JSON Schema of the final answer. When set, the agent must end by calling a
   * `final_answer` tool with these arguments, and assertions can target fields with `path`.
   * When unset, the answer is the agent's final text.
   */
  answerSchema: z.record(z.string(), z.unknown()).optional(),
  /** Optional LLM judge, used by cases that have a `rubric`. */
  judge: z.object({ model: z.string().default("claude-haiku-5-5") }).optional(),
  configs: z.array(configEntrySchema).min(1),
});
export type EvalConfig = z.infer<typeof evalConfigSchema>;

const path = z.string().optional().describe("Dot path into the structured answer, e.g. 'invoices' or 'gap.amount'");

export const assertionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("contains"), value: z.string(), path, ignoreCase: z.boolean().default(true) }),
  z.object({ type: z.literal("notContains"), value: z.string(), path, ignoreCase: z.boolean().default(true) }),
  z.object({ type: z.literal("regex"), pattern: z.string(), flags: z.string().default("i"), path }),
  z.object({ type: z.literal("equals"), value: z.unknown(), path }),
  /** Same set of strings, order and case ignored. */
  z.object({ type: z.literal("setEquals"), value: z.array(z.string()), path }),
  z.object({ type: z.literal("numberClose"), value: z.number(), tolerance: z.number().default(0.01), path }),
  z.object({ type: z.literal("toolCalled"), name: z.string(), minTimes: z.number().int().default(1) }),
  z.object({ type: z.literal("toolNotCalled"), name: z.string() }),
  z.object({ type: z.literal("maxToolCalls"), value: z.number().int() }),
]);
export type Assertion = z.infer<typeof assertionSchema>;

export const caseSchema = z.object({
  id: z.string(),
  prompt: z.string(),
  /** Free labels for per-group reporting (difficulty, category...). */
  tags: z.array(z.string()).default([]),
  expect: z.array(assertionSchema).default([]),
  /** Optional rubric for the LLM judge (needs `judge` in the config). */
  rubric: z.string().optional(),
  /** Restrict this case to some configs (ids). */
  configs: z.array(z.string()).optional(),
});
export type EvalCase = z.infer<typeof caseSchema>;
