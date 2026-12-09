// Optional LLM judge for open-ended answers. Code assertions are preferred whenever a
// case has a checkable answer; the judge is for what code cannot check (tone, completeness).
import type Anthropic from "@anthropic-ai/sdk";
import type { MessagesClient } from "./agent.js";
import { emptyUsage, type Usage } from "./pricing.js";
import type { EvalCase } from "./schema.js";

const VERDICT: Anthropic.Tool = {
  name: "verdict",
  description: "Record whether the answer meets the rubric.",
  input_schema: {
    type: "object",
    properties: {
      pass: { type: "boolean", description: "true only if every point of the rubric is met" },
      reason: { type: "string", description: "One or two sentences" },
    },
    required: ["pass", "reason"],
  },
};

export function makeJudge(client: MessagesClient, model: string) {
  return async (c: EvalCase, answer: unknown, toolCalls: string[]): Promise<{ pass: boolean; reason: string; usage: Usage }> => {
    const res = await client.create({
      model,
      max_tokens: 2000,
      system: "You grade an AI assistant's answer against a rubric. Be strict: pass only if every point is met. Answer by calling the verdict tool.",
      tools: [VERDICT],
      tool_choice: { type: "auto" },
      messages: [{
        role: "user",
        content: `<task>${c.prompt}</task>\n<rubric>${c.rubric}</rubric>\n<tools_called>${toolCalls.join(", ") || "none"}</tools_called>\n<answer>${typeof answer === "string" ? answer : JSON.stringify(answer)}</answer>`,
      }],
    });
    const usage = { ...emptyUsage(), input: res.usage.input_tokens, output: res.usage.output_tokens };
    const v = res.content.find((b): b is Anthropic.ToolUseBlock => b.type === "tool_use" && b.name === "verdict");
    if (!v) return { pass: false, reason: "judge gave no verdict", usage };
    const input = v.input as { pass?: unknown; reason?: unknown };
    return { pass: input.pass === true, reason: String(input.reason ?? ""), usage };
  };
}
