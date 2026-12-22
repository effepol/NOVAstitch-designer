// Module p, P4: the window's side of the bridge. The switch, the consent asked once, a drag in progress,
// unknown tools, wrong arguments and a command's refusal: each refused with its code and reason, and
// the tool runs only when everything passes.

import { check, done } from "../core/testkit";
import { CommandError } from "../core/commands";
import { setLanguage } from "../core/i18n";
import { consentState, handleRequest, registerTool, resetConsent, type Gate, type WindowReply } from "./bridge";
import { setSwitch, switchOn, type SwitchSide } from "./switch";

async function main() {
setLanguage("it");

let on = true;
let dragging = false;
let asked = 0;
let answer = true;
const gate: Gate = {
  switchOn: () => on,
  askConsent: async () => {
    asked++;
    return answer;
  },
  dragging: () => dragging,
};
const refused = (r: WindowReply, code: string) => !r.ok && r.code === code && r.reason.length > 0;

let ran = 0;
const offFake = (() => {
  // a stand-in for program_status, its calls counted
  return registerTool("program_status", (args) => {
    ran++;
    return { open: true, args };
  });
})();

// 1 the switch off: refused, nothing asked, nothing run
on = false;
let r = await handleRequest({ id: 1, tool: "program_status", args: {} }, gate);
check(refused(r, "switch_off") && asked === 0 && ran === 0, "1 switch off: refused «switch_off», no question, nothing run");
on = true;

// 2 the first request asks once; allowed, the next ones do not ask again
r = await handleRequest({ id: 2, tool: "program_status", args: {} }, gate);
check(r.ok && asked === 1 && ran === 1, "2 the first request asks the user once, then runs");
await handleRequest({ id: 3, tool: "program_status", args: {} }, gate);
check(asked === 1 && ran === 2, "  the next ones do not ask again");

// 3 denied: refused until the switch is turned off and on again
resetConsent();
answer = false;
r = await handleRequest({ id: 4, tool: "program_status", args: {} }, gate);
const r2 = await handleRequest({ id: 5, tool: "program_status", args: {} }, gate);
check(refused(r, "consent") && refused(r2, "consent") && asked === 2 && ran === 2, "3 denied: refused «consent», asked once, nothing run");
check(consentState() === "denied", "  it stays denied");
answer = true;
const side: SwitchSide = { save: async () => {}, open: async () => {}, close: async () => {} };
await setSwitch(false, side);
await setSwitch(true, side);
check(switchOn() && consentState() === "ask", "  off and on again: the next request asks again");
r = await handleRequest({ id: 6, tool: "program_status", args: {} }, gate);
check(r.ok && asked === 3, "  and, allowed, runs");

// 4 two requests at once share one question
resetConsent();
const [a, b] = await Promise.all([handleRequest({ id: 7, tool: "program_status" }, gate), handleRequest({ id: 8, tool: "program_status" }, gate)]);
check(a.ok && b.ok && asked === 4, "4 two requests at once: one question");

// 5 a drag in progress: refused, nothing run
dragging = true;
const before = ran;
r = await handleRequest({ id: 9, tool: "program_status", args: {} }, gate);
check(refused(r, "dragging") && ran === before, "5 dragging: refused «dragging», nothing run");
dragging = false;

// 6 a tool the program does not have
r = await handleRequest({ id: 10, tool: "fly_away", args: {} }, gate);
check(refused(r, "unknown_tool") && !r.ok && r.reason.includes("fly_away"), "6 unknown tool: refused with its name");

// 7 arguments outside the schema (program_status takes none)
r = await handleRequest({ id: 11, tool: "program_status", args: { width: 3 } }, gate);
check(!r.ok && r.code === "bad_argument" && r.field === "width", "7 an argument the tool does not take: refused «bad_argument», field width");

// 8 a command's refusal comes back with its code, field and reason
offFake();
const off8 = registerTool("program_status", () => {
  throw new CommandError("out_of_range", "La larghezza va da 0,5 a 12 mm.", "width");
});
r = await handleRequest({ id: 12, tool: "program_status", args: {} }, gate);
check(
  !r.ok && r.code === "out_of_range" && r.field === "width" && r.reason === "La larghezza va da 0,5 a 12 mm. Se il valore viene dall'utente, non correggerlo da solo: chiedigli quale vuole.",
  "8 CommandError: code, field and reason as they are; out of range: ask the user, not correct it (07/12)",
);
off8();
const off8b = registerTool("program_status", () => {
  throw new CommandError("locked", "«Cerchio» è bloccato", "ids");
});
r = await handleRequest({ id: 13, tool: "program_status", args: {} }, gate);
check(!r.ok && r.reason === "«Cerchio» è bloccato", "  another refusal: its reason alone");
off8b();

// 9 any other failure: «failed», with the message
const off9 = registerTool("program_status", () => {
  throw new Error("boom");
});
r = await handleRequest({ id: 13, tool: "program_status", args: {} }, gate);
check(refused(r, "failed") && !r.ok && r.reason.includes("boom"), "9 another error: refused «failed» with its message");
off9();

// 10 only the catalogue's program tools can be registered
let threw = false;
try {
  registerTool("read_instructions", () => null);
} catch {
  threw = true;
}
check(threw, "10 read_instructions is answered by novastitch mcp, not by the program");

done("assistente bridge");
}

void main();
