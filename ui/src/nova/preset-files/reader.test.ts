// Module q: a file of presets opened as a design is refused, saying what it is
// (SPEC §15); the open design and the file stay as they were. Designs, those
// that carry presets included, open as before.

import { check, done } from "../core/testkit";
import { openBytes } from "../../lib/actions";
import { emptyDoc, useStore } from "../../store";
import { setLanguage } from "../core/i18n";
import { DamagedFileError, readProject } from "../format/read";
import { installFormat } from "../format/install";
import { NotADesignError } from "./notice";

const bytes = (v: unknown) => new TextEncoder().encode(JSON.stringify(v));
const hoop = { type: "hoop", id: "org.example.a", rev: 1, name: "A", data: { name: "A", width: 100, height: 100 } };
const file = { version: 1, content: "presets", name: "x", threads: [], objects: [], presets: [hoop], nova: { schemaVersion: 1 } };
const refusal = (v: unknown, name = "miei.nsd"): Error | null => {
  try {
    readProject(name, bytes(v));
    return null;
  } catch (e) {
    return e as Error;
  }
};

setLanguage("it");
const e = refusal(file);
check(e instanceof NotADesignError && e.message === "“miei.nsd” contiene preset (telai), non un disegno. Il file non è stato toccato.", `refused, saying what it holds: ${e?.message}`);
check(refusal({ ...file, nova: { schemaVersion: 99 } }) instanceof NotADesignError, "also one of a newer version: content comes first");
check(refusal({ ...file, objects: undefined }) instanceof NotADesignError, "also without the objects list: not «damaged»");
check(refusal(file, "miei.json") instanceof NotADesignError, "whatever its extension");
check(/font/.test(refusal({ ...file, content: "font" })?.message ?? ""), "a content this version does not know is said, not opened");
const { content: _c, ...design } = { ...emptyDoc(), presets: [hoop] } as ReturnType<typeof emptyDoc> & { content?: string; presets: unknown[] };
check(refusal(design) === null && refusal({ ...design, content: "design" }) === null, "a design with copies of presets opens");
check(JSON.stringify((readProject("d.nsd", bytes(design)).doc as unknown as typeof design).presets) === JSON.stringify([hoop]), "and keeps them");
check(refusal({ a: 1 }) instanceof DamagedFileError && refusal([]) instanceof DamagedFileError, "what is not a design at all stays «damaged»");
setLanguage("en");
check(/hoops/.test(refusal(file)?.message ?? ""), `in English: ${refusal(file)?.message}`);

async function open() {
  const off = installFormat({ fs: {} as never, askPath: async () => null });
  const toasts: string[] = [];
  useStore.setState({ toast: ((m: string) => void toasts.push(m)) as never });
  const before = useStore.getState().doc;
  await openBytes("miei.nsd", "/x/miei.nsd", bytes(file));
  check(useStore.getState().doc === before && toasts.length === 1 && toasts[0].includes("miei.nsd"), "File ▸ Open: the message, the open design untouched");
  off();
}
open().then(() => done("module q, the reader"), (x) => {
  console.error(x);
  process.exit(1);
});
