# Example: mcp-lettrage (bank reconciliation)

The 54 eval cases of [mcp-lettrage](https://github.com/m02xime/mcp-lettrage), converted to mcp-evals: one bank statement line per case, structured answer (`final_answer` with invoices, credit notes, gap type, gap amount), graded with `setEquals` / `equals` / `numberClose`.

Configs: `no-tools` (the whole synthetic customer ledger pasted into the prompt, `ledger.md`), `v1` and `v2` (the hosted server's two tool versions over Streamable HTTP). All data is synthetic.

```bash
npx tsx src/cli.ts validate examples/mcp-lettrage/evals.config.json
npx tsx src/cli.ts run examples/mcp-lettrage/evals.config.json --yes   # 486 conversations on Haiku, ~$0.45
```
