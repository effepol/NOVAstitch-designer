// Module c, correction 2 of build 0.3.0-2 (the human decision-maker, 03/12): with the Select
// tool the cross's normal colour is NOVAstitch red #CC1219 instead of grey; the
// green «aligned» with its thicker line stays; every other tool stays grey; the
// system pointer does not change.

import { check, done } from "../core/testkit";
import { activateDrawingTool, setCanvasPointer, setFilumLastPoint, systemCursorHidden } from "../core/registry";
import { openPrefs } from "../core/prefs";
import { setLanguage } from "../core/i18n";
import type { Vec2 } from "../../types";
import { installSatinTools } from "../satin-tools/install";
import { CROSS_COLORS, armStyle, crossFor, drawCross } from "./cross";
import { createViewAids } from "./settings";
import { installViewAids } from "./install";

/** A canvas that records each stroke with its colour and width (in CSS px at scale 4). */
function strokes(tool: string, cursor: Vec2, last: Vec2 | null) {
  const log: { color: string; width: number }[] = [];
  let color = "";
  let width = 0;
  const ctx = new Proxy(
    {},
    {
      get: (_o, k) => (k === "stroke" ? () => log.push({ color, width: width * 4 }) : () => {}),
      set: (_o, k, v) => {
        if (k === "strokeStyle") color = v;
        if (k === "lineWidth") width = v;
        return true;
      },
    },
  ) as unknown as CanvasRenderingContext2D;
  const cross = crossFor({ tool, cursor, last });
  drawCross(ctx, { scale: 4, ox: 0, oy: 0, width: 400, height: 400 }, cursor, cross);
  return { cross, log };
}

(async () => {
  check(CROSS_COLORS.select === "#CC1219", "the red is NOVAstitch's #CC1219");

  // with Select: red, green where aligned (thicker)
  let r = strokes("select", [10.04, 35.2], [10, 20]);
  check(r.cross.normal === "#CC1219", "Select: the normal colour is red #CC1219");
  check(r.log.length === 2 && r.log[0].color === CROSS_COLORS.aligned && r.log[0].width === 2, "Select, aligned: the vertical arm is green and thicker");
  check(r.log[1].color === "#CC1219" && r.log[1].width === 1, "Select, not aligned: the horizontal arm is red, thin");
  r = strokes("select", [42, 77], null);
  check(r.log.every((x) => x.color === "#CC1219" && x.width === 1), "Select, nothing to align with: both arms red");

  // the other tools: grey as before
  r = strokes("pen", [10.04, 35.2], [10, 20]);
  check(r.cross.normal === CROSS_COLORS.normal && r.log[1].color === CROSS_COLORS.normal && r.log[0].color === CROSS_COLORS.aligned, "Pen: grey, green where aligned (as before)");
  setLanguage("en");
  const offM = installSatinTools();
  for (const tool of ["m.twoRails", "m.split"]) {
    activateDrawingTool(tool);
    r = strokes(tool, [5, 5], [5, 9]);
    check(r.cross.normal === CROSS_COLORS.normal && r.log.some((x) => x.color === CROSS_COLORS.normal) && !r.log.some((x) => x.color === "#CC1219"), `${tool}: grey as before`);
  }
  activateDrawingTool("select");
  offM();

  // the window cross (crossWindow) takes the same colours
  check(armStyle(false, "#CC1219") === "1px solid #CC1219" && armStyle(true, "#CC1219") === `2px solid ${CROSS_COLORS.aligned}`, "window cross with Select: red, green and thicker where aligned");
  check(armStyle(false, CROSS_COLORS.normal) === `1px solid ${CROSS_COLORS.normal}`, "window cross with the other tools: grey");

  // the system pointer: hidden exactly as before, whatever the tool
  const files = new Map<string, string>();
  const aids = createViewAids(await openPrefs({ read: async (n) => files.get(n) ?? null, write: async (n, x) => void files.set(n, x), rename: async (a, b) => void (files.set(b, files.get(a)!), files.delete(a)) }));
  const off = installViewAids(aids);
  await aids.set("cursor.mode", "crossCanvas");
  setFilumLastPoint(() => null);
  setCanvasPointer("select", [1, 1]);
  const withSelect = systemCursorHidden();
  setCanvasPointer("pen", [1, 1]);
  check(withSelect === systemCursorHidden() && withSelect, "the system pointer does not change with the tool (hidden while a cross is on, as before)");
  setCanvasPointer("pen", null);
  off();
  done("module c, the cross's colour with Select");
})();
