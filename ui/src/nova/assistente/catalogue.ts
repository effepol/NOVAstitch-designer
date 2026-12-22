// Module p: the tools as strumenti.json lists them (one file for `novastitch mcp` and the program).

import catalogue from "./strumenti.json";
import type { Schema } from "./args";

export interface ToolEntry {
  name: string;
  title: string;
  where: "local" | "program";
  description: string;
  inputSchema: Schema;
}

export const TOOLS: ToolEntry[] = (catalogue as unknown as { tools: ToolEntry[] }).tools;

export const toolEntry = (name: string): ToolEntry | undefined => TOOLS.find((t) => t.name === name);
