// Module p, phase 4, block 3: the chat's panel on the real window (Chromium, Playwright), with a fake model.
// The button in the rail's corner opens the panel (block 4); a message typed in the box and sent with Enter; the fake model
// asks for a rectangle, then answers: the rectangle is in the design (one Undo step), the panel shows the
// message, the tool and the answer; «Nuova chat» empties it. A photo of the panel goes to the folder given
// (or the system's temporary folder). Not in `npm test` (the window checks are skipped on GitHub): by hand.
//
// Use (from the repository's root; first: npm run wasm):
//   node ui/src/nova/assistente/chat-finestra.mjs [folder for the photo]

import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(here, "../../../..");
const UI = path.join(REPO, "ui");
const OUT = process.argv[2] ?? os.tmpdir();
const { chromium } = createRequire(path.join(REPO, "package.json"))("playwright");

let failed = 0;
const check = (ok, msg) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${msg}`);
  if (!ok) failed++;
};

const { createServer } = await import(pathToFileURL(path.join(UI, "node_modules/vite/dist/node/index.js")).href);
// NOVAstitch (module m, B2): strictPort false, another port when one is taken (checks running at the same time)
const server = await createServer({ root: UI, configFile: path.join(UI, "vite.config.ts"), server: { port: 0, strictPort: false, hmr: false }, logLevel: "error", clearScreen: false });
await server.listen();
const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ locale: "it-IT", viewport: { width: 1366, height: 768 } })).newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(server.resolvedUrls.local[0]);
  await page.waitForSelector(".menu-btn", { timeout: 60000 });
  await page.waitForTimeout(1500);

  // the browser build has no desktop: the panel is installed here with a fake model
  const before = await page.evaluate(async () => {
    const { useStore } = await import("/src/store.ts");
    const { installChatPanel } = await import("/src/nova/assistente/install.ts");
    const { Chat } = await import("/src/nova/assistente/chat.ts");
    const { DEFAULT_CHAT } = await import("/src/nova/assistente/chatConnections.ts");
    const script = [
      { text: "Faccio un rettangolo.", calls: [{ id: "c1", name: "add_shape", args: { kind: "rect", center: [60, 60], w: 30, h: 20, stitch: "fill" } }], stop: "tools", model: "finto", raw: [] },
      { text: "Fatto: un rettangolo di 30 × 20 mm.", calls: [], stop: "end", model: "finto", raw: [] },
    ];
    const chat = new Chat({
      settings: async () => DEFAULT_CHAT,
      turn: async () => {
        await new Promise((r) => setTimeout(r, 300));
        return script.shift();
      },
      models: async () => [],
      readFile: async () => null,
      gate: { switchOn: () => true, askConsent: async () => true, dragging: () => false, inProgram: true },
    });
    installChatPanel(chat);
    const s = useStore.getState();
    return { objects: s.doc.objects.length, past: s.past.length };
  });

  const button = page.locator('.rail-corner button[data-nova="p"][title="Chat"]');
  await button.waitFor({ timeout: 10000 });
  check(await button.isVisible(), "the «Chat» button in the rail's corner");
  await button.click();
  const panel = page.locator('[data-nova-chat="panel"]');
  await panel.waitFor({ timeout: 10000 });
  check(await panel.isVisible(), "it opens the chat's panel");
  const input = panel.locator('[data-nova-chat="input"]');
  await input.fill("Fammi un rettangolo 30 × 20");
  await input.press("Enter");
  await panel.locator('[data-nova-chat-entry="assistant"]', { hasText: "Fatto" }).waitFor({ timeout: 10000 });
  const entries = await panel.locator("[data-nova-chat-entry]").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-nova-chat-entry")}: ${e.textContent}`));
  check(entries[0] === "user: Fammi un rettangolo 30 × 20" && entries.some((e) => e === "tool: ✓ Aggiungi forma") && entries.at(-1).startsWith("assistant: Fatto"), `the message, the tool, the answer (${entries.join(" | ")})`);
  check((await input.inputValue()) === "", "the box empty after sending");
  const after = await page.evaluate(async () => {
    const { useStore } = await import("/src/store.ts");
    const s = useStore.getState();
    return { objects: s.doc.objects.length, past: s.past.length };
  });
  check(after.objects === before.objects + 1 && after.past === before.past + 1, `the rectangle in the design, one Undo step (${before.objects} → ${after.objects})`);
  await page.waitForTimeout(300);
  const photo = path.join(OUT, "chat-pannello.png");
  await page.screenshot({ path: photo });
  console.log(`photo: ${photo}`);
  await panel.locator('[data-nova-chat="new"]').click();
  check((await panel.locator("[data-nova-chat-entry]").count()) === 0, "«Nuova chat»: empty");
  check(errors.length === 0, `no errors in the window${errors.length ? ": " + errors.join(" | ") : ""}`);
} finally {
  await browser.close();
  await server.close();
}
if (failed) {
  console.log(`${failed} FAIL`);
  process.exit(1);
}
