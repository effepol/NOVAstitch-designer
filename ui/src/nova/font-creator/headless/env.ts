// Module k: what the program's modules expect of a window, for Node (the headless «font crea»):
// a storage in memory, a Web Worker that does nothing (the engine is called directly), a window to
// send events on. Import it first: the store reads localStorage when it loads.

const mem = new Map<string, string>();
const g = globalThis as unknown as { localStorage?: Storage; Worker?: unknown; window?: unknown };
if (!g.localStorage)
  g.localStorage = {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, String(v)),
    removeItem: (k: string) => void mem.delete(k),
    clear: () => mem.clear(),
    key: (i: number) => [...mem.keys()][i] ?? null,
    get length() {
      return mem.size;
    },
  } as Storage;
if (!g.Worker)
  g.Worker = class {
    onmessage: unknown = null;
    onerror: unknown = null;
    postMessage() {}
    addEventListener() {}
    removeEventListener() {}
    terminate() {}
  };
if (!g.window) g.window = new EventTarget();

export {};
