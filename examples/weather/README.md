# Example: fictional weather network

`server.mjs` is a tiny stdio MCP server over **made-up** stations and readings (year 2031), so a model cannot know the answers without the tools. Three configs: no tools, only `get_reading`, all three tools. Free-text answers graded with regex / contains / tool assertions, plus one case graded by an LLM judge.

```bash
npx tsx src/cli.ts validate examples/weather/evals.config.json
npx tsx src/cli.ts run examples/weather/evals.config.json
```
