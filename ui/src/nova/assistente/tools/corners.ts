// Module p, phase 3, set_corners: module m's «Angoli» buttons from the chat. One type (normal, mitred, capped,
// overlap) on one corner (`corner`, its number) or on every corner that is not "free" (m.corners.apply), or
// «Rendi modificabile» (style free: m.corners.free) on one corner or on all; of a satin or of the «Dividi e
// dirigi» group it is a piece of. One Undo step; the answer gives each corner's type. No sharp corner, or
// nothing that would change: no step, and the answer says so.

import { useStore } from "../../../store";
import type { SplitGroup, StitchDocument } from "../../../types";
import { CommandError, runCommand } from "../../core/commands";
import { t } from "../../core/i18n";
import { applyCorners, CORNER_STYLES, cornerStyleOf, cornerTypes, type CornerStyle } from "../../satin-tools/corners";
import "../../satin-tools/texts";
import { splitGroupOf, splitGroupState } from "../../satin-tools/group";
import { splitGroupInfo } from "./split";
import { boxOf, cornerList } from "./design";
import "../texts";

type Args = Record<string, unknown>;

const refuse = (code: string, key: string, vars: Record<string, string | number> = {}, field?: string): never => {
  throw new CommandError(code, t(key, vars), field);
};

const state = () => {
  const s = useStore.getState();
  return { can_undo: s.past.length > 0, can_redo: s.future.length > 0 };
};

/** The styles the corners chosen can have (a piece stays a column), or already have. */
function possibleStyles(doc: StitchDocument, id: string, corner: number | undefined, targets: { kind: string | null }[]): CornerStyle[] {
  return CORNER_STYLES.filter((x) => targets.every((c) => c.kind === x) || applyCorners(doc, corner !== undefined ? { id, style: x, corner } : { id, style: x }) !== doc);
}

export function setCorners(a: Args): Record<string, unknown> {
  const doc = useStore.getState().doc;
  const id = String(a.id);
  const style = String(a.style);
  const corner = a.corner === undefined ? undefined : Number(a.corner);
  const o = doc.objects.find((x) => x.id === id);
  if (!o) return refuse("not_found", "p.tool.not_found", { id }, "id");
  const g: SplitGroup | undefined = splitGroupOf(doc, id);
  if (!g && o.stitch.type !== "satin") refuse("not_satin", "p.tool.corners_not_satin", { name: o.name }, "id");
  const members = g ? doc.objects.filter((x) => g.pieceIds.includes(x.id) || g.linkIds.includes(x.id)) : [o];
  const locked = members.find((x) => x.locked);
  if (locked) refuse("locked", "p.tool.locked", { name: locked.name }, "id");
  // module m makes a group changed by hand loose instead of making it again: told, not done
  if (g && splitGroupState(doc, g).state !== "ok") refuse("group_edited", "p.tool.split_group_edited", { group: g.id }, "id");
  const types = cornerTypes(doc, id);
  if (!types.length) return { corners: 0, changed: false, note: t("p.tool.corners_none", { name: o.name }), ...state() };
  if (corner !== undefined && corner >= types.length)
    refuse("out_of_range", "p.tool.corners_no_such", { name: o.name, corner, last: types.length - 1 }, "corner");
  // the corners the command works on: the one chosen, or (none chosen) those it would change
  const free = style === "free";
  const targets = types.filter((c) => (corner !== undefined ? c.index === corner : free ? c.kind && c.kind !== "free" : c.kind !== "free"));
  const answer = (d: StitchDocument, at: string, changed: boolean, extra: Record<string, unknown> = {}) => ({
    corners: types.length,
    ...(corner !== undefined ? { corner } : {}),
    style: cornerStyleOf(d, at),
    corner_types: cornerList(d, at),
    changed,
    ...extra,
    ...state(),
  });
  // nothing to do: every corner already free (a style with no corner chosen), or the type it already has
  if (!targets.length) return answer(doc, id, false, { note: t(free ? "p.tool.corners_none_to_free" : "p.tool.corners_all_free", { name: o.name }) });
  if (targets.every((c) => c.kind === style)) return answer(doc, id, false);
  const before = new Set(doc.objects.map((x) => x.id));
  if (free) runCommand("m.corners.free", corner !== undefined ? { id, corner } : { id });
  else runCommand("m.corners.apply", corner !== undefined ? { id, style, corner } : { id, style });
  const now = useStore.getState().doc;
  // a satin whose corners would leave a piece that is no column: module m changes nothing
  // as module m's «Angoli» tool, which skips a style a piece cannot have: the model is told the styles that can go there
  if (now === doc) {
    const can = possibleStyles(doc, id, corner, targets).filter((x) => x !== style);
    const blocked = t("p.tool.corners_blocked", { name: o.name, style });
    const next = can.length ? t("p.tool.corners_possible", { styles: can.map((x) => `${x} («${t(`m.corners.${x}`)}»)`).join(", ") }) : t("p.tool.corners_none_possible");
    throw new CommandError("not_a_column", `${blocked} ${next}`, "style");
  }
  const made = now.objects.filter((x) => !before.has(x.id));
  const piece = made.find((x) => x.stitch.type === "satin") ?? now.objects.find((x) => x.id === id);
  const g2 = piece ? splitGroupOf(now, piece.id) : undefined;
  if (made.length) useStore.setState({ selection: made.map((x) => x.id), nodeSel: [] });
  return answer(now, piece?.id ?? id, true, {
    ...(made.length ? { objects: made.map((x) => ({ id: x.id, name: x.name, stitch: x.stitch.type, box: boxOf(x) })) } : {}),
    ...(g2 ? { split_group: splitGroupInfo(now, g2) } : {}),
  });
}
