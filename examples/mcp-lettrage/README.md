# Example: mcp-lettrage (bank reconciliation)

The 54 eval cases of [mcp-lettrage](https://github.com/m02xime/mcp-lettrage), converted to mcp-evals: one bank statement line per case, structured answer (`final_answer` with invoices, credit notes, gap type, gap amount), graded with `setEquals` / `equals` / `numberClose`.

Configs: `no-tools` (the whole synthetic customer ledger pasted into the prompt, `ledger.md`), `v1` and `v2` (the hosted server's two tool versions over Streamable HTTP). All data is synthetic.

```bash
npx tsx src/cli.ts validate examples/mcp-lettrage/evals.config.json
npx tsx src/cli.ts run examples/mcp-lettrage/evals.config.json --yes   # 486 conversations on Haiku, ~$0.45, ~35 min
```

`concurrency` is 1 on purpose: the hosted demo server allows 60 requests per minute per IP. A first run at concurrency 4 hit that limit: tool calls came back as "too many requests", the agent answered "unknown", and v2 dropped from ~99 % to 86 %. That run is why mcp-evals now counts tool errors and warns when they may come from the infrastructure.
