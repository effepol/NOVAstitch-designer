/// <reference lib="webworker" />
// Module q (B124): the joints of a lettering off the main thread (joinRun.ts).
import { joiner, type JoinAnswer, type JoinRequest } from "./joinRun";

const join = joiner();
const say = (a: JoinAnswer) => self.postMessage(a);

self.onmessage = ({ data }: MessageEvent<JoinRequest>) => {
  try {
    say({ id: data.id, routes: join(data) });
  } catch (err) {
    say({ id: data.id, error: err instanceof Error ? err.message : String(err) });
  }
};
