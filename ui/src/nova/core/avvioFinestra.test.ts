// The window at start (module 0, 17/12, build 0.7.0-ottimizza.2: the window did not open). tauri.conf.json starts it
// hidden ("visible": false, contract rev 2155/2208) and the app's .setup() maximizes and shows it. Tauri keeps only the
// LAST .setup() given to the Builder: a second one (module p's bridge) silently replaced the first and the window
// stayed hidden. So:
// w.1 src-tauri/src/lib.rs gives the Builder exactly one .setup( (comments left out)
// w.2 that setup shows the window "main" (maximize, show, set_focus) before it starts module p's bridge
//     (nova_ponte::init), whose result it returns: the window is shown even when the bridge fails
// w.3 the window starts hidden only because that setup shows it
import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.join(process.cwd(), "..");
const code = readFileSync(path.join(root, "src-tauri", "src", "lib.rs"), "utf8")
  .split("\n")
  .map((l) => l.replace(/\/\/.*$/, ""))
  .join("\n");
const setups = code.split(".setup(").length - 1;
check(setups === 1, `w.1 lib.rs: one .setup( on the Builder (found ${setups})`);
const at = code.indexOf(".setup(");
const body = at < 0 ? "" : code.slice(at, code.indexOf("})", at) + 2);
const i = (s: string) => body.indexOf(s);
check(i('get_webview_window("main")') >= 0 && i(".maximize()") >= 0 && i(".show()") >= 0 && i(".set_focus()") >= 0, "w.2 the setup maximizes, shows and focuses the window «main»");
const ponte = i("nova_ponte::init(app)");
check(ponte > i(".show()") && i(".show()") >= 0 && !/nova_ponte::init\(app\)\s*\?/.test(body) && /nova_ponte::init\(app\)\s*\}\)$/.test(body.trim()), "w.2 then it starts the bridge and returns its result (the window already shown)");
const conf = JSON.parse(readFileSync(path.join(root, "src-tauri", "tauri.conf.json"), "utf8")) as { app: { windows: { label?: string; visible?: boolean }[] } };
const main = conf.app.windows.find((w) => (w.label ?? "main") === "main");
check(!!main && (main.visible !== false || i(".show()") >= 0), `w.3 the window «main» starts hidden only if the setup shows it (visible: ${String(main?.visible)})`);
done("avvio della finestra");
