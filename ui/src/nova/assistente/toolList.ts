// Module p, P6: the list of the assistant's tools for module w (chapter 3 of the manual for models), made
// from strumenti.json, the same file `novastitch mcp` shows the model: every tool with its parameters, units,
// limits and valid values. STRUMENTI.md beside this file is this text; toolList.test.ts checks they agree
// (UPDATE=1 rewrites it).

import { TOOLS } from "./catalogue";
import type { Schema } from "./args";

const WHERE: Record<string, string> = {
  local: "riga di comando (risponde anche a programma chiuso)",
  program: "programma aperto, assistente acceso",
};

function kind(s: Schema): string {
  if (s.type === "array") {
    const it = s.items;
    const inner = it?.type === "array" ? `[${it.items?.type ?? "?"}, …]` : (it?.type ?? "?");
    return `array di ${inner}`;
  }
  return s.type ?? "qualsiasi";
}

function limits(s: Schema): string {
  const out: string[] = [];
  if (s.enum) out.push(`uno di: ${s.enum.map((v) => `\`${String(v)}\``).join(", ")}`);
  if (s.minimum !== undefined) out.push(`min ${s.minimum}`);
  if (s.maximum !== undefined) out.push(`max ${s.maximum}`);
  if (s.minItems !== undefined || s.maxItems !== undefined) {
    const a = s.minItems ?? 0;
    const b = s.maxItems;
    out.push(b === undefined ? `almeno ${a} elementi` : a === b ? `${a} elementi` : `da ${a} a ${b} elementi`);
  }
  if (s.default !== undefined) out.push(`predefinito \`${JSON.stringify(s.default)}\``);
  return out.join("; ") || "—";
}

const cell = (v: string) => v.replace(/\|/g, "\\|").replace(/\n/g, " ");

export function toolListMarkdown(): string {
  const lines: string[] = [
    "# Strumenti dell'assistente (modulo p)",
    "",
    "Elenco per il capitolo 3 del manuale per modelli (modulo w). È fatto da `ui/src/nova/assistente/strumenti.json`, lo stesso file che `novastitch mcp` mostra al modello: non si scrive a mano.",
    "",
    "Regole comuni:",
    "",
    "- Misure in millimetri sul telaio: x verso destra, y verso il basso, 0,0 nell'angolo in alto a sinistra del telaio. Angoli in gradi.",
    "- Ogni strumento che cambia il disegno è un passo di Annulla. La selezione non è un passo.",
    "- Gli strumenti che lavorano su oggetti, senza `ids`, usano gli oggetti selezionati dall'utente.",
    "- Un valore fuori dai limiti, un parametro sconosciuto o un oggetto che non c'è vengono rifiutati con il motivo (codice, campo, motivo in italiano e in inglese) e il disegno non cambia.",
    "- Gli strumenti del programma rispondono solo con il programma aperto, l'assistente acceso nelle Preferenze ▸ Assistito e il permesso dato dall'utente alla prima connessione.",
    "",
  ];
  for (const tool of TOOLS) {
    const props = Object.entries(tool.inputSchema.properties ?? {});
    const req = new Set(tool.inputSchema.required ?? []);
    lines.push(`## \`${tool.name}\` — ${tool.title}`, "", `Dove: ${WHERE[tool.where] ?? tool.where}.`, "", tool.description, "");
    if (!props.length) lines.push("Nessun parametro.", "");
    else {
      lines.push("| Parametro | Tipo | Obbligatorio | Limiti e valori | Descrizione |", "|---|---|---|---|---|");
      for (const [name, s] of props) lines.push(`| \`${name}\` | ${kind(s)} | ${req.has(name) ? "sì" : "no"} | ${cell(limits(s))} | ${cell(s.description ?? "")} |`);
      lines.push("");
    }
  }
  return lines.join("\n");
}
