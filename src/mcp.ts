// Connects to any MCP server (stdio or Streamable HTTP) and exposes its tools to the agent loop.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { getDefaultEnvironment, StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import type { ServerSpec } from "./schema.js";

export interface McpTool {
  name: string;
  description?: string;
  inputSchema: Record<string, unknown>;
}

export interface McpConnection {
  tools: McpTool[];
  call(name: string, args: unknown): Promise<{ text: string; isError: boolean }>;
  close(): Promise<void>;
}

/** "${VAR}" -> process.env.VAR, so secrets stay in the environment, not in config files. */
export const expandEnv = (s: string, env = process.env) => s.replace(/\$\{(\w+)\}/g, (_m, k: string) => env[k] ?? "");

export async function connect(spec: ServerSpec, only?: string[]): Promise<McpConnection> {
  const client = new Client({ name: "mcp-evals", version: "0.1.0" });
  const transport =
    spec.type === "stdio"
      ? new StdioClientTransport({
          command: expandEnv(spec.command),
          args: spec.args.map((a) => expandEnv(a)),
          cwd: spec.cwd,
          env: { ...getDefaultEnvironment(), ...Object.fromEntries(Object.entries(spec.env).map(([k, v]) => [k, expandEnv(v)])) },
          stderr: "ignore",
        })
      : new StreamableHTTPClientTransport(new URL(expandEnv(spec.url)), {
          requestInit: { headers: Object.fromEntries(Object.entries(spec.headers).map(([k, v]) => [k, expandEnv(v)])) },
        });
  await client.connect(transport);
  const listed = (await client.listTools()).tools;
  const tools = listed
    .filter((t) => !only || only.includes(t.name))
    .map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema as Record<string, unknown> }));
  if (only) {
    const missing = only.filter((n) => !tools.some((t) => t.name === n));
    if (missing.length) throw new Error(`Server does not expose: ${missing.join(", ")}`);
  }
  return {
    tools,
    async call(name, args) {
      try {
        const res = await client.callTool({ name, arguments: (args ?? {}) as Record<string, unknown> });
        const content = (res.content ?? []) as { type: string; text?: string }[];
        const text = content.map((c) => (c.type === "text" ? c.text : `[${c.type}]`)).join("\n");
        return { text, isError: !!res.isError };
      } catch (e) {
        return { text: e instanceof Error ? e.message : String(e), isError: true };
      }
    },
    close: () => client.close(),
  };
}
