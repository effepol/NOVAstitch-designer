// NOVAstitch (module 0, Signor Poletti rev 2155): at start the program opens maximized, not at
// 1440 × 900 in the middle of the screen (Filum). The size stays, for when the window is restored.

import { check, done } from "./testkit";
import { readFileSync } from "node:fs";
import path from "node:path";

const conf = JSON.parse(readFileSync(path.join(process.cwd(), "..", "src-tauri", "tauri.conf.json"), "utf8")) as { app: { windows: { maximized?: boolean; width: number; height: number }[] } };
const w = conf.app.windows[0];
check(conf.app.windows.length === 1 && w.maximized === true, "the main window opens maximized");
check(w.width === 1440 && w.height === 900, "restored, it is still 1440 × 900");
done("0 avvio a schermo intero");
