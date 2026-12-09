import type Anthropic from "@anthropic-ai/sdk";
import type { MessagesClient } from "../src/agent.js";

export function message(content: Anthropic.ContentBlock[], stop: Anthropic.StopReason, input = 1000, output = 100): Anthropic.Message {
  return {
    id: "msg", type: "message", role: "assistant", model: "claude-haiku-5-5", content, stop_reason: stop, stop_sequence: null,
    usage: { input_tokens: input, output_tokens: output, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 },
  } as unknown as Anthropic.Message;
}
export const toolUse = (id: string, name: string, input: unknown) => ({ type: "tool_use", id, name, input }) as Anthropic.ToolUseBlock;
export const text = (t: string) => ({ type: "text", text: t, citations: null }) as Anthropic.TextBlock;

/** A fake client driven by a function of the request (so concurrent runs stay independent). */
export class FakeClient implements MessagesClient {
  calls: Anthropic.MessageCreateParamsNonStreaming[] = [];
  constructor(private respond: (p: Anthropic.MessageCreateParamsNonStreaming) => Anthropic.Message) {}
  async create(p: Anthropic.MessageCreateParamsNonStreaming) {
    this.calls.push(structuredClone(p));
    return this.respond(p);
  }
}

/** Scripted fake: returns the next message of the list on each call. */
export const scripted = (msgs: Anthropic.Message[]) => new FakeClient(() => {
  const m = msgs.shift();
  if (!m) throw new Error("script exhausted");
  return m;
});
