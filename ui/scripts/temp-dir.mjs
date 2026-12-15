// A temporary folder removed when the process ends: normal end, a thrown error (a failed test included) or an
// interrupt (Ctrl-C, kill). Before it, test-match.mjs left a «filum-test-*» folder of about 0.5 GB at every run, and
// r-strada-a / r-postino / r-ritroso one «r-*» folder for every design: the disk filled up (r, 15/12).
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const made = [];
const clean = () => {
  for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true });
};
let hooked = false;
const hook = () => {
  if (hooked) return;
  hooked = true;
  process.on("exit", clean);
  for (const [sig, code] of [["SIGINT", 130], ["SIGTERM", 143], ["SIGHUP", 129]])
    process.on(sig, () => {
      clean();
      process.exit(code);
    });
};

/** A new folder under the system's temporary folder, `prefix` + random; removed when the process ends. */
export function tempDir(prefix) {
  hook();
  const d = mkdtempSync(path.join(tmpdir(), prefix));
  made.push(d);
  return d;
}
