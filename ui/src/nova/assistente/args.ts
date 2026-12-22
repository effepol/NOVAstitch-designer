// Module p: the arguments of a tool checked against its schema in strumenti.json (the same file
// `novastitch mcp` lists to the model), before anything runs. A wrong argument is refused with the
// parameter's name and the reason; values of stitches are then checked against the limits table
// (nova/core/stitchLimits.ts) by the commands themselves.

import { t } from "../core/i18n";
import "./texts";

export interface Schema {
  type?: "object" | "string" | "number" | "integer" | "boolean" | "array";
  properties?: Record<string, Schema>;
  required?: string[];
  additionalProperties?: boolean;
  enum?: unknown[];
  minimum?: number;
  maximum?: number;
  items?: Schema;
  minItems?: number;
  maxItems?: number;
  default?: unknown;
  description?: string;
}

export type ArgCheck = { ok: true } | { ok: false; code: "bad_argument"; field: string; reason: string };

const ok: ArgCheck = { ok: true };
const bad = (field: string, key: string, vars: Record<string, string | number> = {}): ArgCheck => ({ ok: false, code: "bad_argument", field, reason: t(key, { field, ...vars }) });

function typeOk(type: Schema["type"], v: unknown): boolean {
  switch (type) {
    case undefined:
      return true;
    case "object":
      return typeof v === "object" && v !== null && !Array.isArray(v);
    case "array":
      return Array.isArray(v);
    case "integer":
      return typeof v === "number" && Number.isInteger(v);
    case "number":
      return typeof v === "number" && Number.isFinite(v);
    default:
      return typeof v === type;
  }
}

/** Checks `value` against `schema`; `field` names it in the reason (e.g. "nodes.2"). */
export function checkArgs(schema: Schema, value: unknown, field = ""): ArgCheck {
  const name = field || "arguments";
  if (!typeOk(schema.type, value)) return bad(name, "p.arg.type", { type: t(`p.type.${schema.type}`) });
  if (schema.enum && !schema.enum.some((e) => e === value)) return bad(name, "p.arg.enum", { values: schema.enum.map(String).join(", ") });
  if (typeof value === "number") {
    if (schema.minimum !== undefined && value < schema.minimum) return bad(name, "p.arg.min", { min: schema.minimum });
    if (schema.maximum !== undefined && value > schema.maximum) return bad(name, "p.arg.max", { max: schema.maximum });
  }
  if (Array.isArray(value)) {
    const min = schema.minItems ?? 0;
    const max = schema.maxItems ?? Infinity;
    if (value.length < min || value.length > max) return bad(name, "p.arg.items", { min, max: max === Infinity ? "∞" : max });
    if (schema.items)
      for (let i = 0; i < value.length; i++) {
        const r = checkArgs(schema.items, value[i], `${name}.${i}`);
        if (!r.ok) return r;
      }
  }
  if (schema.type === "object" && typeof value === "object" && value) {
    const o = value as Record<string, unknown>;
    const props = schema.properties ?? {};
    for (const req of schema.required ?? []) if (o[req] === undefined) return bad(field ? `${field}.${req}` : req, "p.arg.missing");
    for (const [k, v] of Object.entries(o)) {
      const sub = field ? `${field}.${k}` : k;
      if (!(k in props)) {
        if (schema.additionalProperties === false) return bad(sub, "p.arg.unknown");
        continue;
      }
      const r = checkArgs(props[k], v, sub);
      if (!r.ok) return r;
    }
  }
  return ok;
}

/** The arguments with the schema's defaults filled in (top level only). */
export function withDefaults(schema: Schema, args: Record<string, unknown>): Record<string, unknown> {
  const out = { ...args };
  for (const [k, s] of Object.entries(schema.properties ?? {})) if (out[k] === undefined && s.default !== undefined) out[k] = s.default;
  return out;
}
