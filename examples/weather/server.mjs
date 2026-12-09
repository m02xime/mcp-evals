#!/usr/bin/env node
// A tiny stdio MCP server over a FICTIONAL weather network (made-up stations, year 2031).
// A model cannot know these values without the tools, which makes it a clean demo of
// what an eval of "no tools vs MCP server" measures.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { reading, STATIONS } from "./data.mjs";

const server = new McpServer({ name: "weather-example", version: "0.1.0" });
const text = (o) => ({ content: [{ type: "text", text: JSON.stringify(o) }] });

server.registerTool("list_stations", {
  description: "List the weather stations of the network with their altitude and region.",
  inputSchema: {},
}, async () => text(Object.entries(STATIONS).map(([name, s]) => ({ name, ...s }))));

server.registerTool("get_reading", {
  description: "Daily reading (max/min temperature in °C, rain in mm) for one station and one date (YYYY-MM-DD, year 2031).",
  inputSchema: { station: z.string(), date: z.string().regex(/^2031-\d{2}-\d{2}$/) },
}, async ({ station, date }) => {
  if (!STATIONS[station]) return { ...text({ error: `Unknown station ${station}. Use list_stations.` }), isError: true };
  return text(reading(station, date));
});

server.registerTool("compare_stations", {
  description: "Readings of every station for one date, sorted by max temperature (warmest first).",
  inputSchema: { date: z.string().regex(/^2031-\d{2}-\d{2}$/) },
}, async ({ date }) => text(Object.keys(STATIONS).map((s) => reading(s, date)).sort((a, b) => b.temp_max_c - a.temp_max_c)));

await server.connect(new StdioServerTransport());
