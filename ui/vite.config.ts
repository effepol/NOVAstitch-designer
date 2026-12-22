import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { execSync } from "node:child_process";
import pkg from "./package.json";

// NOVAstitch (module 0, Architect rev 2018–2019): the technical report after «Ottimizza disegno» exists only in
// technical builds (build.yml `draft`: VITE_NOVA_TECH=1); in a release __NOVA_TECH__ is false
// and the window's code is left out. The build's version and commit go into the report.
const commit = (() => {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "";
  }
})();

// Cross-origin isolation lets the on-device AI models use threads
// (SharedArrayBuffer); the Tauri app sends the same headers.
const isolation = { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" };

// Shared by the browser build and the Tauri shells (desktop + mobile).
export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  // NOVAstitch (module m, B2): Vite's cache in ui/.vite, each working copy its own (they share node_modules: two
  // windows at once rewrote the same cache, «504 Outdated Optimize Dep»)
  cacheDir: ".vite",
  server: { port: 1420, strictPort: true, host: process.env.TAURI_DEV_HOST || false, headers: isolation },
  preview: { headers: isolation },
  worker: { format: "es" },
  build: { target: "es2022", sourcemap: true },
  envPrefix: ["VITE_", "TAURI_ENV_"],
  // NOVAstitch (module 0, rev 2018): see the head of this file
  define: {
    __NOVA_TECH__: JSON.stringify(process.env.VITE_NOVA_TECH === "1"),
    __NOVA_BUILD__: JSON.stringify({ version: pkg.version, commit }),
  },
});
