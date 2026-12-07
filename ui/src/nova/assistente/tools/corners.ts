// Module p, phase 3, set_corners: the four «Angoli» buttons of module m from the chat. One style (normal,
// mitred, capped, overlap) on every sharp corner of a satin, or of the «Dividi e dirigi» group it is a
// piece of (m.corners.apply), one Undo step. No sharp corner: no step, and the answer says so.

import { useStore } from "../../../store";
import type { SplitGroup } from "../../../types";
import { CommandError, runCommand } from "../../core/commands";
import { t } from "../../core/i18n";
import { cornerCount, cornerStyleOf } from "../../satin-tools/corners";
import { splitGroupOf, splitGroupState } from "../../satin-tools/group";
import { splitGroupInfo } from "./split";
import { boxOf } from "./design";
import "../texts";

type Args = Record<string, unknown>;

const refuse = (code: string, key: string, vars: Record<string, string | number> = {}, field?: string): never => {
  throw new CommandError(code, t(key, vars), field);
};

const state = () => {
  const s = useStore.getState();
  return { can_undo: s.past.length > 0, can_redo: s.future.length > 0 };
};

export function setCorners(a: Args): Record<string, unknown> {
  const doc = useStore.getState().doc;
  const id = String(a.id);
  const style = String(a.style);
  const o = doc.objects.find((x) => x.id === id);
  if (!o) return refuse("not_found", "p.tool.not_found", { id }, "id");
  const g: SplitGroup | undefined = splitGroupOf(doc, id);
  if (!g && o.stitch.type !== "satin") refuse("not_satin", "p.tool.corners_not_satin", { name: o.name }, "id");
  const members = g ? doc.objects.filter((x) => g.pieceIds.includes(x.id) || g.linkIds.includes(x.id)) : [o];
  const locked = members.find((x) => x.locked);
  if (locked) refuse("locked", "p.tool.locked", { name: locked.name }, "id");
  // module m makes a group changed by hand loose instead of making it again: told, not done
  if (g && splitGroupState(doc, g).state !== "ok") refuse("group_edited", "p.tool.split_group_edited", { group: g.id }, "id");
  const corners = cornerCount(doc, id);
  if (!corners) return { corners: 0, changed: false, note: t("p.tool.corners_none", { name: o.name }), ...state() };
  if (cornerStyleOf(doc, id) === style) return { corners, style, changed: false, ...state() };
  const before = new Set(doc.objects.map((x) => x.id));
  runCommand("m.corners.apply", { id, style });
  const now = useStore.getState().doc;
  // a satin whose corners would leave a piece that is no column: module m changes nothing
  if (now === doc) refuse("not_a_column", "p.tool.corners_blocked", { name: o.name, style }, "style");
  const made = now.objects.filter((x) => !before.has(x.id));
  const piece = made.find((x) => x.stitch.type === "satin") ?? now.objects.find((x) => x.id === id);
  const g2 = piece ? splitGroupOf(now, piece.id) : undefined;
  if (made.length) useStore.setState({ selection: made.map((x) => x.id), nodeSel: [] });
  return {
    corners,
    style: piece ? cornerStyleOf(now, piece.id) : style,
    changed: true,
    ...(made.length ? { objects: made.map((x) => ({ id: x.id, name: x.name, stitch: x.stitch.type, box: boxOf(x) })) } : {}),
    ...(g2 ? { split_group: splitGroupInfo(now, g2) } : {}),
    ...state(),
  };
}
