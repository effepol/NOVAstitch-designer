// Module p, P4: the arguments checked against a tool's schema, each refusal naming the parameter.

import { check, done } from "../core/testkit";
import { setLanguage } from "../core/i18n";
import { checkArgs, withDefaults, type Schema } from "./args";
import { TOOLS } from "./catalogue";

setLanguage("it");

const schema: Schema = {
  type: "object",
  properties: {
    kind: { type: "string", enum: ["rect", "ellipse"] },
    w: { type: "number", minimum: 1, maximum: 500 },
    sides: { type: "integer", minimum: 3 },
    ids: { type: "array", items: { type: "string" }, minItems: 1 },
    at: { type: "array", items: { type: "number" }, minItems: 2, maxItems: 2 },
    closed: { type: "boolean", default: true },
  },
  required: ["kind"],
  additionalProperties: false,
};

const fail = (v: unknown) => {
  const r = checkArgs(schema, v);
  return r.ok ? null : r;
};

check(checkArgs(schema, { kind: "rect", w: 30, sides: 5, ids: ["o1"], at: [10, 20], closed: false }).ok, "1 good arguments pass");
check(fail({})?.field === "kind" && fail({})!.reason.includes("Manca"), "2 a required one missing: named");
check(fail({ kind: "star" })?.field === "kind" && fail({ kind: "star" })!.reason.includes("rect, ellipse"), "3 outside the list: the valid values in the reason");
check(fail({ kind: "rect", w: 0.5 })?.field === "w" && fail({ kind: "rect", w: 0.5 })!.reason.includes("1"), "4 below the minimum");
check(fail({ kind: "rect", w: 900 })?.field === "w", "  above the maximum");
check(fail({ kind: "rect", w: "30" })?.field === "w" && fail({ kind: "rect", w: "30" })!.reason.includes("numero"), "5 the wrong type");
check(fail({ kind: "rect", w: Number.NaN })?.field === "w", "  NaN is not a number");
check(fail({ kind: "rect", sides: 4.5 })?.field === "sides", "  a whole number");
check(fail({ kind: "rect", ids: [] })?.field === "ids", "6 too few items");
check(fail({ kind: "rect", ids: ["o1", 2] })?.field === "ids.1", "  a wrong item named with its place");
check(fail({ kind: "rect", at: [1, 2, 3] })?.field === "at", "  too many items");
check(fail({ kind: "rect", colour: "red" })?.field === "colour" && fail({ kind: "rect", colour: "red" })!.code === "bad_argument", "7 an unknown parameter: refused");
check(fail([1])?.field === "arguments", "8 not an object at all");
check(withDefaults(schema, { kind: "rect" }).closed === true && withDefaults(schema, { kind: "rect", closed: false }).closed === false, "9 defaults filled in, given values kept");

// 10 every tool's schema is an object schema that refuses unknown parameters
for (const tool of TOOLS) {
  check(tool.inputSchema.type === "object" && tool.inputSchema.additionalProperties === false, `10 ${tool.name}: an object, no unknown parameters`);
  check(typeof tool.title === "string" && tool.title.length > 0 && (tool.where === "local" || tool.where === "program"), `   ${tool.name}: title and where`);
  check(checkArgs(tool.inputSchema, {}).ok === !(tool.inputSchema.required?.length), `   ${tool.name}: no arguments pass only when none is required`);
}

done("assistente args");
