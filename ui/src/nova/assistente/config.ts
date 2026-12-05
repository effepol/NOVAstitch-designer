// Module p: what «Copia la configurazione per Claude» copies, and the line for Claude Code. The path is
// novastitch.exe's, beside the program on Windows (the desktop side tells it); where the program does
// not know it (Linux: the command line is a file of its own) a placeholder the user completes.

export const PLACEHOLDER = "/percorso/di/novastitch";

/** Claude for desktop: claude_desktop_config.json (Settings ▸ Developer ▸ Edit Config). */
export function claudeDesktopConfig(cliPath: string | null): string {
  return JSON.stringify({ mcpServers: { novastitch: { command: cliPath ?? PLACEHOLDER, args: ["mcp"] } } }, null, 2);
}

/** Claude Code: one command line, for every project of the user. */
export function claudeCodeLine(cliPath: string | null): string {
  const p = cliPath ?? PLACEHOLDER;
  const quoted = /[\s"]/.test(p) ? `"${p.replace(/"/g, '\\"')}"` : p;
  return `claude mcp add --scope user novastitch -- ${quoted} mcp`;
}
