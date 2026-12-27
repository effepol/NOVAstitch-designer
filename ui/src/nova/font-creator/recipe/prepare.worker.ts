/// <reference lib="webworker" />
// Module q (B153): the routes of a font's letters off the main thread (prepareRun.ts).
import { prepareShape, type Shape } from "./prepare";
import type { JoinTable } from "./joins";

export type ShapeAnswer = { table: JoinTable } | { error: string };

self.onmessage = ({ data }: MessageEvent<Shape>) => {
  let answer: ShapeAnswer;
  try {
    answer = { table: prepareShape(data) };
  } catch (err) {
    answer = { error: err instanceof Error ? err.message : String(err) };
  }
  self.postMessage(answer);
};
