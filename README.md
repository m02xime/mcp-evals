# mcp-evals

[![CI](https://github.com/m02xime/mcp-evals/actions/workflows/ci.yml/badge.svg)](https://github.com/m02xime/mcp-evals/actions/workflows/ci.yml) [![npm](https://img.shields.io/npm/v/@m02xime/mcp-evals)](https://www.npmjs.com/package/@m02xime/mcp-evals)

**Does your MCP server actually make the agent better? Measure it.**

`mcp-evals` runs the same test cases through Claude in several configurations (no tools, your MCP server, another version of it, a competitor's) and tells you, with numbers: pass rate, which tools were called, tokens, cost, latency, and how stable the results are across reruns.

| | no tools | server v1 | server v2 |
|---|---:|---:|---:|
| **Pass rate** (54 cases × 3 passes, ± std dev) | 99.4 % ± 1.1 | **86.4 %** ± 1.1 | **99.4 %** ± 1.1 |
| Input tokens / run | 23,064 | 6,891 | 10,820 |
| Cost / run | $0.0014 | $0.0008 | $0.0009 |
| Latency p50 / p95 | 2.8 / 4.1 s | 4.9 / 7.7 s | 3.7 / 5.2 s |
| Tool calls / run | 0 | 3.4 | 2.2 |

*[`examples/mcp-lettrage`](examples/mcp-lettrage/sample-run/report.md): a bank-reconciliation MCP server, hosted, Claude Haiku 5.5. The no-tools baseline gets the whole ledger pasted into its prompt (23k tokens). v1 fails every credit-note and every discount case; v2 fixes them at the same cost, with fewer tool calls and lower latency.*

Two things this tool caught that a demo would not:

- **A missing capability fails silently.** v1 cannot see credit notes, so the agent finds the right invoice and the right gap amount, then calls it a *partial payment*. The answer looks confident and plausible; only the assertions show it is wrong, 12 times out of 12.
- **The infrastructure can fake a regression.** A first run at concurrency 4 hit the hosted server's rate limit: tool calls came back as "too many requests", the agent honestly answered "unknown", and v2 dropped to 86 %. mcp-evals now counts tool errors per run and puts a warning at the top of the report when they may come from the infrastructure ([that run is kept](examples/mcp-lettrage/results-rate-limited/report.md)).

## Why

Most MCP servers ship with a demo and no evidence. But a tool can make an agent worse: a vague description gets ignored, a missing field makes the model guess, an extra tool adds latency for nothing. And "it worked when I tried it" says nothing about the 20 % of cases where it does not, or about whether it still works after you change a description.

`mcp-evals` turns that into a repeatable experiment:

- **Same cases, several configurations**: a no-tools baseline, one or more MCP servers (stdio or Streamable HTTP), optionally a subset of their tools.
- **Graded in code** whenever possible: assertions on the answer (text or structured JSON) and on the tool calls. An **LLM judge** is available for what code cannot check.
- **Several passes per case**, so you see variance and flaky cases, not one lucky run.
- **Cost and latency** next to accuracy, because "2 points better at 3× the price" is a real trade-off.
- **A Markdown report** that compares every configuration with the baseline, case by case.

## Quickstart

```bash
npm install -g @m02xime/mcp-evals        # or: npx @m02xime/mcp-evals ...
mcp-evals validate evals.config.json     # connects your servers, checks the cases, no API call
mcp-evals run evals.config.json          # needs ANTHROPIC_API_KEY (env or ./.env)
```

Try it on the bundled example, a tiny MCP server over a **fictional** weather network that no model can know without the tools:

```bash
git clone https://github.com/m02xime/mcp-evals && cd mcp-evals && npm install
npx tsx src/cli.ts validate examples/weather/evals.config.json
npx tsx src/cli.ts run examples/weather/evals.config.json      # 54 conversations on Haiku, ~$0.01
```

## Config

```json
{
  "cases": "cases.jsonl",
  "model": "claude-haiku-5-5",
  "effort": "medium",
  "runs": 3,
  "system": "You answer questions about ... Use the tools available to you.",
  "configs": [
    { "id": "no-tools" },
    { "id": "local", "server": { "type": "stdio", "command": "node", "args": ["dist/server.js"], "env": { "DATABASE_URL": "${DATABASE_URL}" } } },
    { "id": "hosted", "server": { "type": "http", "url": "https://example.com/mcp", "headers": { "Authorization": "Bearer ${MY_TOKEN}" } } },
    { "id": "lookup-only", "server": { "type": "stdio", "command": "node", "args": ["dist/server.js"] }, "tools": ["lookup"] }
  ]
}
```

| Field | Default | |
|---|---|---|
| `cases` | required | JSONL file, relative to the config |
| `model`, `effort` | `claude-haiku-5-5`, `medium` | the agent under test |
| `runs` | 3 | passes per case and config |
| `concurrency`, `maxTurns`, `maxTokens` | 4, 10, 8000 | |
| `system` | generic | system prompt shared by every config |
| `answerSchema` | none | JSON Schema of a structured answer: the agent must end with a `final_answer` tool call, and assertions can target fields with `path` |
| `judge` | none | `{ "model": "..." }` to grade cases that have a `rubric` |
| `configs[]` | required | `id`, optional `server` (`stdio` or `http`), `tools` (subset), `systemAppend` / `systemAppendFile` (extra context for this config only, e.g. data pasted into a no-tools baseline) |

`${VAR}` in commands, args, env, URLs and headers is read from the environment, so secrets stay out of the config file.

## Cases

One JSON object per line:

```json
{"id":"tmax-valmoret","prompt":"What was the maximum temperature at Valmoret on 2031-03-14?","tags":["lookup"],"expect":[{"type":"regex","pattern":"11[.,]6"},{"type":"toolCalled","name":"get_reading"}]}
{"id":"sailor-summary","prompt":"In two sentences, tell a sailor what the weather was like at Port-Aurel on 2031-11-20.","expect":[{"type":"regex","pattern":"25[.,]2"}],"rubric":"At most two sentences, gives 25.2 °C and no rain, invents no wind data."}
```

| Assertion | Checks |
|---|---|
| `contains` / `notContains` `{value, ignoreCase?}` | substring in the answer (or in `path`) |
| `regex` `{pattern, flags?}` | regular expression (default flags `i`) |
| `equals` `{value}` | deep equality, usually with `path` |
| `setEquals` `{value: string[]}` | same set, order and case ignored (e.g. invoice numbers) |
| `numberClose` `{value, tolerance?}` | number within tolerance (default 0.01) |
| `toolCalled` `{name, minTimes?}` / `toolNotCalled` `{name}` | the agent did (not) call a tool |
| `maxToolCalls` `{value}` | at most N tool calls |

A run **passes** when every assertion (and the judge, if there is a `rubric`) passes; the **score** is the fraction that passed, for partial credit. `tags` group results in the report, and `configs` restricts a case to some configurations.

## Report

`mcp-evals run` writes `results.json` (every run: answer, tool sequence, tokens, latency, assertion details) and `report.md`:

- a summary table per configuration: pass rate ± std dev across passes, cases that always / sometimes / never pass, tokens, cost, p50/p95 latency, turns, tool calls, tool usage;
- pass rate per tag;
- case-level differences against the first configuration (✅ better, ❌ worse);
- the failed runs and why (which assertion, which judge reason).

`mcp-evals report results.json` re-renders the Markdown from saved results.

## Examples

- [`examples/weather`](examples/weather): a self-contained stdio server over fictional data, 9 cases in free-text mode, regex and tool assertions, one judged case, and a config that exposes a single tool. [Sample run](examples/weather/sample-run/report.md): no tools 0 %, one tool 50 %, all tools 100 %, for $0.0085.
- [`examples/mcp-lettrage`](examples/mcp-lettrage): the 54 bank-reconciliation cases of [mcp-lettrage](https://github.com/m02xime/mcp-lettrage) in structured-answer mode, against the **hosted** server over HTTP (v1 and v2 endpoints) and a no-tools baseline that gets the whole ledger in its prompt. [Sample run](examples/mcp-lettrage/sample-run/report.md): it reproduces the project's own eval harness (v1 86.4 % vs 87.0 %, v2 99.4 % vs 98.8 %).

## Library

```ts
import { loadEval, runEval, summarize, markdownReport } from "@m02xime/mcp-evals";
import Anthropic from "@anthropic-ai/sdk";

const loaded = await loadEval("evals.config.json");
const { results } = await runEval({ loaded, client: new Anthropic().messages });
console.log(markdownReport({ model: loaded.cfg.model, effort: loaded.cfg.effort, results, summaries: summarize(results, loaded.cases, loaded.cfg.model) }));
```

`runEval` takes any object with a `create(params)` method compatible with `client.messages`, which is how the tests run the whole pipeline offline against the real example server.

## Design choices

- **Manual agent loop**, not a framework: every turn, tool call and token is visible and counted, and the loop is ~100 lines you can read.
- **`tool_choice: auto`** and a nudge instead of forced tool use, which current Claude models reject; a model that never calls `final_answer` fails the case instead of being forced.
- **No fallback model**: a refusal counts as a failure, so every number comes from the model under test.
- **Costs** use the published per-token prices of known models; unknown models report `n/a` rather than a guess.
- **Prompt caching** is on: the shared system prompt and tool definitions are cached across turns, which matters for baselines that paste large contexts.

## License

MIT. The example data is entirely fictional.
