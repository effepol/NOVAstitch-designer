/// <reference lib="webworker" />
// Module m, B39–B40 (rev 2461–2462): «Dividi e dirigi»'s Enter off the main thread. One plan per message, in the
// order they come; the answers by number.
//
// The plan needs no engine, but lib/convertActions (the shape's satins put in the design) loads the engine client,
// which starts a worker of its own: here it gets one that does nothing, set before the modules load.
(self as unknown as { Worker: unknown }).Worker = class {
  onmessage = null;
  onerror = null;
  postMessage(): void {}
  terminate(): void {}
  addEventListener(): void {}
  removeEventListener(): void {}
};
const job = import("./splitJob");

self.onmessage = async (e: MessageEvent<{ n: number; job: import("./splitJob").SplitJob }>) => {
  const { n } = e.data;
  try {
    const m = await job;
    m.applySplitContext(e.data.job.ctx);
    self.postMessage({ n, ok: true, answer: m.answerOf(e.data.job) });
  } catch (err) {
    self.postMessage({ n, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
