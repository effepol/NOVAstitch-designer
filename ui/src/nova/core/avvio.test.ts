// NOVAstitch (module 0, the human decision-maker rev 2155): at start the program opens maximized, not at
// 1440 × 900 in the middle of the screen (Filum). The size stays, for when the window is restored.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";

const conf = JSON.parse(readFileSync(path.join(process.cwd(), "..", "src-tauri", "tauri.conf.json"), "utf8")) as { app: { windows: { maximized?: boolean; visible?: boolean; width: number; height: number }[] } };
const w = conf.app.windows[0];
check(conf.app.windows.length === 1 && w.maximized === true, "the main window opens maximized");
check(w.width === 1440 && w.height === 900, "restored, it is still 1440 × 900");
// contract rev 2208 («ingrandita», the Windows taskbar in sight): without its frame Windows does not keep `maximized`;
// the window starts hidden and the program maximizes it, then shows it (not full screen)
const lib = readFileSync(path.join(process.cwd(), "..", "src-tauri", "src", "lib.rs"), "utf8");
const setup = lib.slice(lib.indexOf(".setup(|app|"));
check(w.visible === false, "it starts hidden (no frame at 1440 × 900 before it is maximized)");
check(lib.includes(".setup(|app|") && setup.indexOf("w.maximize()") > 0 && setup.indexOf("w.maximize()") < setup.indexOf("w.show()"), "at start: maximized, then shown");
check(!/set_fullscreen|"fullscreen":\s*true/.test(lib + JSON.stringify(conf)), "maximized, not full screen: the taskbar stays in sight");
done("0 avvio a schermo intero");
