import { describe, expect, it } from "vitest";
import { FINAL_ANSWER_TOOL, runCase } from "../src/agent.js";
import type { McpConnection } from "../src/mcp.js";
import { caseSchema, evalConfigSchema } from "../src/schema.js";
import { message, scripted, text, toolUse } from "./helpers.js";

const fakeConn = (): McpConnection & { seen: unknown[] } => {
  const seen: unknown[] = [];
  return {
    seen,
    tools: [{ name: "lookup", description: "Look up a value", inputSchema: { type: "object", properties: { key: { type: "string" } } } }],
    async call(name, args) { seen.push({ name, args }); return name === "lookup" ? { text: '{"value":42}', isError: false } : { text: "nope", isError: true }; },
    async close() {},
  };
};
const cfgText = evalConfigSchema.parse({ cases: "x", configs: [{ id: "a" }] });
const cfgStructured = evalConfigSchema.parse({
  cases: "x", configs: [{ id: "a" }],
  answerSchema: { properties: { value: { type: "number" } }, required: ["value"] },
});

describe("runCase", () => {
  it("free-text mode: calls tools through MCP, grades the final text, measures usage", async () => {
    const conn = fakeConn();
    const c = caseSchema.parse({ id: "c1", prompt: "What is the value?", expect: [{ type: "regex", pattern: "42" }, { type: "toolCalled", name: "lookup" }] });
    const client = scripted([
      message([toolUse("t1", "lookup", { key: "v" })], "tool_use"),
      message([text("The value is 42.")], "end_turn", 2000, 50),
    ]);
    const r = await runCase({ client, cfg: cfgText, configId: "a", run: 1, c, conn, system: "sys" });
    expect(r).toMatchObject({ pass: true, score: 1, answer: "The value is 42.", toolCalls: ["lookup"], turns: 2 });
    expect(r.usage).toMatchObject({ input: 3000, output: 150 });
    expect(conn.seen).toEqual([{ name: "lookup", args: { key: "v" } }]);
    const req = client.calls[1]!;
    expect(req.messages.at(-1)).toMatchObject({ role: "user", content: [{ type: "tool_result", tool_use_id: "t1", content: '{"value":42}', is_error: false }] });
    expect(client.calls[0]).toMatchObject({ tool_choice: { type: "auto" }, output_config: { effort: "medium" }, cache_control: { type: "ephemeral" } });
  });

  it("no-tools baseline sends no tools at all", async () => {
    const c = caseSchema.parse({ id: "c1", prompt: "?", expect: [{ type: "contains", value: "don't know" }] });
    const client = scripted([message([text("I don't know.")], "end_turn")]);
    const r = await runCase({ client, cfg: cfgText, configId: "a", run: 1, c, system: "sys" });
    expect(r.pass).toBe(true);
    expect(client.calls[0]!.tools).toBeUndefined();
  });

  it("structured mode: grades final_answer arguments and nudges once if the model answers in prose", async () => {
    const c = caseSchema.parse({ id: "c1", prompt: "?", expect: [{ type: "equals", path: "value", value: 42 }] });
    const client = scripted([message([text("It's 42")], "end_turn"), message([toolUse("f", FINAL_ANSWER_TOOL, { value: 42 })], "tool_use")]);
    const r = await runCase({ client, cfg: cfgStructured, configId: "a", run: 1, c, system: "sys" });
    expect(r).toMatchObject({ pass: true, answer: { value: 42 }, toolCalls: [] });
    expect(client.calls[0]!.tools!.map((t) => (t as { name: string }).name)).toEqual([FINAL_ANSWER_TOOL]);
    expect(client.calls[1]!.messages.at(-1)).toMatchObject({ role: "user", content: expect.stringContaining(FINAL_ANSWER_TOOL) });
  });

  it("partial credit, unknown tools, API errors and refusals", async () => {
    const c = caseSchema.parse({ id: "c1", prompt: "?", expect: [{ type: "regex", pattern: "42" }, { type: "maxToolCalls", value: 0 }] });
    const conn = fakeConn();
    const client = scripted([message([toolUse("x", "ghost", {})], "tool_use"), message([text("42")], "end_turn")]);
    const r = await runCase({ client, cfg: cfgText, configId: "a", run: 1, c, conn, system: "sys" });
    expect(r).toMatchObject({ pass: false, score: 0.5, toolCalls: ["ghost"] });
    expect(r).toMatchObject({ toolErrors: 1, toolErrorSamples: ["ghost: nope"] });
    expect(client.calls[1]!.messages.at(-1)).toMatchObject({ content: [{ is_error: true }] });

    const refused = await runCase({ client: scripted([message([], "refusal")]), cfg: cfgText, configId: "a", run: 1, c, system: "s" });
    expect(refused).toMatchObject({ pass: false, score: 0, error: "refusal" });
    const broken = await runCase({ client: scripted([]), cfg: cfgText, configId: "a", run: 1, c, system: "s" });
    expect(broken.error).toMatch(/script exhausted/);
  });

  it("combines code assertions with the LLM judge verdict", async () => {
    const c = caseSchema.parse({ id: "c1", prompt: "?", expect: [{ type: "contains", value: "42" }], rubric: "Mentions 42 politely" });
    const run = (pass: boolean) => runCase({
      client: scripted([message([text("42, thanks")], "end_turn")]), cfg: cfgText, configId: "a", run: 1, c, system: "s",
      judge: async () => ({ pass, reason: "r", usage: { input: 10, output: 5, cacheRead: 0, cacheWrite: 0 } }),
    });
    expect(await run(true)).toMatchObject({ pass: true, score: 1, judge: { pass: true } });
    expect(await run(false)).toMatchObject({ pass: false, score: 0.5 });
  });
});
