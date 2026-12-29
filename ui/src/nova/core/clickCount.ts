// NOVAstitch (module m, B148): how many clicks a press on the canvas is. The canvas reads it from `pointerdown`,
// whose `detail` some browsers (Chromium, so the program's window on Windows) always give as 0: there a double-click
// never reached the canvas. Where the browser counts, its count is taken as it is; where it gives 0, the canvas counts:
// a press soon after the last, near it and with the same button is one more, as the systems' own double-click.

/** The second press within this long of the first is a double-click (ms; the systems' usual default). */
export const DOUBLE_CLICK_MS = 500;
/** ... and within this far of it (screen pixels). */
export const DOUBLE_CLICK_PX = 4;

export interface Press {
  /** When (ms), where on the screen (pixels) and with which button. */
  t: number;
  x: number;
  y: number;
  button: number;
  /** The browser's own count (`detail`); 0 when it does not count. */
  detail: number;
}

export interface ClickCounter {
  /** The press's clicks: 1 for a single click, 2 for a double-click, and so on. `event`: the browser's event; the
   *  canvas passes the same event again (a press kept for later: a lettering being written, a module's layer), and the
   *  same event gives back the count it had, never one more. */
  press(p: Press, event?: object): number;
}

export function clickCounter(): ClickCounter {
  let last: (Press & { count: number }) | null = null;
  const seen = new WeakMap<object, number>();
  return {
    press(p, event) {
      const again = event ? seen.get(event) : undefined;
      if (again !== undefined) return again;
      const near = !!last && p.button === last.button && p.t - last.t <= DOUBLE_CLICK_MS && Math.hypot(p.x - last.x, p.y - last.y) <= DOUBLE_CLICK_PX;
      // the browser counts: as it is, never once more
      const count = p.detail > 0 ? p.detail : near ? last!.count + 1 : 1;
      last = { ...p, count };
      if (event) seen.set(event, count);
      return count;
    },
  };
}
