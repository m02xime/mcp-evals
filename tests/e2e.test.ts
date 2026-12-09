// End to end without the Anthropic API: the real example MCP server over stdio,
// a fake model that uses the tools it is given, the real runner, stats and report.
import type Anthropic from "@anthropic-ai/sdk";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { connect } from "../src/mcp.js";
import { markdownReport } from "../src/report.js";
import { loadEval, parseCases, runEval } from "../src/runner.js";
import { summarize } from "../src/stats.js";
import { FakeClient, message, text, toolUse } from "./helpers.js";

const WEATHER = fileURLToPath(new URL("../examples/weather/", import.meta.url));

describe("MCP connection", () => {
  it("lists and calls the example server's tools over stdio, honours the tool filter", async () => {
    const conn = await connect({ type: "stdio", command: "node", args: ["server.mjs"], cwd: WEATHER, env: {} });
    expect(conn.tools.map((t) => t.name).sort()).toEqual(["compare_stations", "get_reading", "list_stations"]);
    const r = await conn.call("get_reading", { station: "Valmoret", date: "2031-03-14" });
    expect(JSON.parse(r.text)).toMatchObject({ temp_max_c: 11.6 });
    expect((await conn.call("get_reading", { station: "Lyon", date: "2031-03-14" })).isError).toBe(true);
    await conn.close();

    const one = await connect({ type: "stdio", command: "node", args: ["server.mjs"], cwd: WEATHER, env: {} }, ["get_reading"]);
    expect(one.tools.map((t) => t.name)).toEqual(["get_reading"]);
    await one.close();
    await expect(connect({ type: "stdio", command: "node", args: ["server.mjs"], cwd: WEATHER, env: {} }, ["nope"])).rejects.toThrow(/does not expose: nope/);
  });
});

describe("config and cases", () => {
  it("loads the weather example", async () => {
    const { cfg, cases } = await loadEval(`${WEATHER}evals.config.json`);
    expect(cfg.configs.map((c) => c.id)).toEqual(["no-tools", "one-tool", "all-tools"]);
    expect(cases.length).toBeGreaterThanOrEqual(8);
  });

  it("reports bad cases with file and line", () => {
    expect(() => parseCases('{"id":"a","prompt":"?","expect":[{"type":"contains","value":"x"}]}\n{oops', "c.jsonl")).toThrow("c.jsonl:2: invalid JSON");
    expect(() => parseCases('{"id":"a"}', "c.jsonl")).toThrow(/c.jsonl:1: prompt/);
    const one = '{"id":"a","prompt":"?","expect":[{"type":"contains","value":"x"}]}';
    expect(() => parseCases(`${one}\n${one}`)).toThrow(/duplicate case id "a"/);
  });
});

describe("runEval", () => {
  it("runs every case x config x pass and produces a report", async () => {
    const loaded = await loadEval(`${WEATHER}evals.config.json`);
    loaded.cfg.runs = 2;
    loaded.cfg.judge = undefined;
    loaded.cases = loaded.cases.filter((c) => c.id === "tmax-valmoret" || c.id === "north-ridge");
    // Fake model: with get_reading available it looks the value up, otherwise it admits it does not know.
    const client = new FakeClient((p: Anthropic.MessageCreateParamsNonStreaming) => {
      const last = p.messages.at(-1)!;
      const names = (p.tools ?? []).map((t) => (t as { name: string }).name);
      const prompt = p.messages[0]!.content as string;
      if (Array.isArray(last.content) && last.content[0] && (last.content[0] as { type: string }).type === "tool_result") {
        const value = JSON.parse((last.content[0] as { content: string }).content);
        return message([text(Array.isArray(value) ? value.filter((s: { region: string }) => s.region === "North ridge").map((s: { name: string }) => s.name).join(", ") : `${value.temp_max_c} °C`)], "end_turn");
      }
      if (prompt.includes("Valmoret") && names.includes("get_reading")) return message([toolUse("t", "get_reading", { station: "Valmoret", date: "2031-03-14" })], "tool_use");
      if (prompt.includes("North ridge") && names.includes("list_stations")) return message([toolUse("t", "list_stations", {})], "tool_use");
      return message([text("I don't know.")], "end_turn");
    });
    const seen: number[] = [];
    const { results } = await runEval({ loaded, client, onResult: (_r, done) => seen.push(done) });
    expect(results).toHaveLength(2 * 3 * 2);
    expect(seen.at(-1)).toBe(12);

    const s = summarize(results, loaded.cases, loaded.cfg.model);
    const by = Object.fromEntries(s.map((x) => [x.config, x]));
    expect(by["no-tools"]!.passRate).toBe(0);
    expect(by["one-tool"]!.passRate).toBe(50); // has get_reading but not list_stations
    expect(by["all-tools"]!.passRate).toBe(100);
    expect(by["all-tools"]!.toolUsage).toEqual({ get_reading: 50, list_stations: 50 });

    const md = markdownReport({ model: loaded.cfg.model, effort: loaded.cfg.effort, summaries: s, results });
    expect(md).toContain("**Pass rate**");
    expect(md).toContain("## Case-level differences vs `no-tools`");
    expect(md).toContain("✅ `tmax-valmoret`: 0 % → 100 %");
    expect(md).toContain("## Failed runs");
  });
});
